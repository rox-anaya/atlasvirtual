import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const ALLOWED_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com',
  'live.com', 'yahoo.com', 'icloud.com', 'me.com',
  'proton.me', 'protonmail.com', 'zoho.com', 'gmx.com', 'aol.com'
]);

async function checkIfcProfile(ifcName) {
  const clean = encodeURIComponent(ifcName.trim());
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`https://community.infiniteflight.com/u/${clean}.json`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AtlasVirtual-PWA/1.0' }
    });
    if (!res.ok) return { verified: false, reason: `HTTP ${res.status}` };
    const data = await res.json();
    const exists = Boolean(data?.user?.username);
    return { verified: exists, reason: exists ? 'ok' : 'not_found' };
  } catch (err) {
    return { verified: false, reason: err.name === 'AbortError' ? 'timeout' : 'fetch_error' };
  } finally {
    clearTimeout(timer);
  }
}

async function sendApplicationWebhook(appRow) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_APPLICATIONS;
  if (!webhookUrl) return;

  const payload = {
    embeds: [{
      title: 'New Atlas Virtual Pilot Application',
      color: 0xFCA311,
      fields: [
        { name: 'Pilot / Nickname', value: appRow.pilot_name, inline: true },
        { name: 'IFC Name', value: appRow.ifc_name, inline: true },
        { name: 'Claimed Grade', value: `Grade ${appRow.claimed_grade}`, inline: true },
        { name: 'Discord ID', value: appRow.discord_id, inline: true },
        { name: 'IFC Verified', value: appRow.ifc_verified ? 'Yes' : 'Needs Review', inline: true },
        { name: 'Email', value: appRow.email, inline: false }
      ],
      timestamp: new Date().toISOString()
    }]
  };

  let statusCode = null;
  let ok = false;

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    statusCode = res.status;
    ok = res.ok;
  } catch {
    ok = false;
  }

  await pool.query(
    `INSERT INTO webhook_logs (event_type, payload, status_code, ok)
     VALUES ($1, $2::jsonb, $3, $4)`,
    ['application_created', JSON.stringify(payload), statusCode, ok]
  ).catch(() => {});
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    pilot_name,
    email,
    ifc_name,
    discord_id,
    claimed_grade
  } = req.body || {};

  const cleanName = String(pilot_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanIfc = String(ifc_name || '').trim();
  const cleanDiscord = String(discord_id || '').trim();
  const grade = Number(claimed_grade);

  if (!cleanName || !cleanEmail || !cleanIfc || !cleanDiscord) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const domain = cleanEmail.split('@')[1] || '';
  if (!ALLOWED_EMAIL_DOMAINS.has(domain)) {
    return res.status(400).json({
      error: 'Temporary/disposable emails are not allowed. Use an official email provider.'
    });
  }

  if (!Number.isInteger(grade) || grade < 3 || grade > 5) {
    return res.status(400).json({ error: 'Minimum required Infinite Flight grade is Grade 3.' });
  }

  const ifcCheck = await checkIfcProfile(cleanIfc);

  try {
    const insertSql = `
      INSERT INTO applications (
        pilot_name, email, ifc_name, discord_id, claimed_grade, ifc_verified, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'pending')
      RETURNING id, pilot_name, email, ifc_name, discord_id, claimed_grade, ifc_verified, status, created_at
    `;

    const { rows } = await pool.query(insertSql, [
      cleanName,
      cleanEmail,
      cleanIfc,
      cleanDiscord,
      grade,
      ifcCheck.verified
    ]);

    const created = rows[0];
    await sendApplicationWebhook(created);

    return res.status(201).json({
      id: created.id,
      pilot_name: created.pilot_name,
      ifc_name: created.ifc_name,
      claimed_grade: created.claimed_grade,
      ifc_verified: created.ifc_verified,
      ifc_check_reason: ifcCheck.reason,
      status: created.status
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'An application with this Email, IFC Name, or Discord ID already exists.'
      });
    }
    console.error('apply error:', err);
    return res.status(500).json({ error: 'Database error while saving application.' });
  }
}
