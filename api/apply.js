import crypto from 'crypto';
import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const COOLDOWN_HOURS = 24;

function generateLookupCode() {
  const num = crypto.randomInt(1000, 10000);
  return `AV-${num}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { pilot_name, email, ifc_name, discord_id, claimed_grade } = req.body || {};
    const grade = Number(claimed_grade);

    if (!pilot_name || !email || !ifc_name || !discord_id || Number.isNaN(grade) || grade < 3) {
      return res.status(400).json({ error: 'All fields are required and Grade must be 3 or higher.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanIfc = ifc_name.trim();

    const existingRes = await pool.query(
      `SELECT id, status, lookup_code, created_at, updated_at, deleted_at
       FROM applications
       WHERE LOWER(email) = $1 OR LOWER(ifc_name) = LOWER($2)
       ORDER BY id DESC
       LIMIT 1`,
      [cleanEmail, cleanIfc]
    );

    if (existingRes.rows.length > 0) {
      const latest = existingRes.rows[0];

      if (latest.status === 'accepted') {
        return res.status(409).json({
          error: 'An accepted application already exists for this email or IFC username.',
          status: 'accepted',
        });
      }

      if (latest.status === 'pending' || latest.status === 'on_hold') {
        return res.status(409).json({
          error: `You already have an active ${latest.status.replace('_', ' ')} application (${latest.lookup_code}).`,
          status: latest.status,
        });
      }

      if (latest.status === 'rejected' || latest.status === 'deleted') {
        const referenceTime = latest.status === 'deleted'
          ? (latest.deleted_at || latest.updated_at || latest.created_at)
          : (latest.updated_at || latest.created_at);

        if (referenceTime) {
          const elapsedMs = Date.now() - new Date(referenceTime).getTime();
          const cooldownMs = COOLDOWN_HOURS * 60 * 60 * 1000;
          if (elapsedMs < cooldownMs) {
            const remainingHours = Math.ceil((cooldownMs - elapsedMs) / (60 * 60 * 1000));
            return res.status(429).json({
              error: `Re-application is locked for 24 hours after ${latest.status} status. Try again in about ${remainingHours} hour(s).`,
              status: latest.status,
              retry_after_hours: remainingHours,
            });
          }
        }
      }
    }

    const lookupCode = generateLookupCode();

    const result = await pool.query(
      `INSERT INTO applications
        (pilot_name, email, ifc_name, discord_id, claimed_grade, status, lookup_code, lookup_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, TRUE, NOW(), NOW())
       RETURNING id, lookup_code, status, created_at`,
      [pilot_name.trim(), cleanEmail, cleanIfc, discord_id.trim(), grade, lookupCode]
    );

    const row = result.rows[0];
    return res.status(201).json({
      ok: true,
      id: row.id,
      application_id: row.lookup_code,
      status: row.status,
      created_at: row.created_at,
    });
  } catch (err) {
    console.error('apply error:', err);
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'An application with this email, IFC username, or Request ID already exists.',
      });
    }
    return res.status(500).json({
      error: err.message || 'Could not save application.',
    });
  }
}
