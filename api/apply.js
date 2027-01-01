import crypto from 'crypto';
import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

function generateLookupCode() {
  const year = new Date().getUTCFullYear();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ATV-${year}-${rand}`;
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

    const lookupCode = generateLookupCode();

    const result = await pool.query(
      `INSERT INTO applications
        (pilot_name, email, ifc_name, discord_id, claimed_grade, status, lookup_code, lookup_active)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, TRUE)
       RETURNING id, lookup_code, status`,
      [pilot_name.trim(), email.trim().toLowerCase(), ifc_name.trim(), discord_id.trim(), grade, lookupCode]
    );

    const row = result.rows[0];
    return res.status(201).json({
      ok: true,
      id: row.id,
      application_id: row.lookup_code,
      status: row.status,
    });
  } catch (err) {
    console.error('apply error:', err);
    return res.status(500).json({ error: 'Could not save application.' });
  }
}
