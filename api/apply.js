import crypto from 'crypto';
import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { pilot_name, email, ifc_name, discord_id, claimed_grade } = req.body || {};
    const grade = Number(claimed_grade);
    if (!pilot_name || !email || !ifc_name || !discord_id || Number.isNaN(grade) || grade < 3) {
      return res.status(400).json({ error: 'All fields are required and Grade must be 3 or higher.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanIfc = ifc_name.trim();

    const existing = await pool.query(
      `SELECT id, status, lookup_code FROM applications
       WHERE (LOWER(email) = $1 OR LOWER(ifc_name) = LOWER($2))
         AND status IN ('pending', 'on_hold', 'accepted')
       LIMIT 1`,
      [cleanEmail, cleanIfc]
    );
    if (existing.rows.length) {
      return res.status(409).json({
        error: `You already have an active application (${existing.rows[0].status.replace('_', ' ')}).`,
      });
    }

    let lookupCode = '';
    for (let i = 0; i < 6; i++) {
      const candidate = `AV-${crypto.randomInt(1000, 10000)}`;
      const dup = await pool.query(`SELECT 1 FROM applications WHERE lookup_code = $1 LIMIT 1`, [candidate]);
      if (!dup.rows.length) { lookupCode = candidate; break; }
    }
    if (!lookupCode) lookupCode = `AV-${Date.now().toString().slice(-4)}`;

    const result = await pool.query(
      `INSERT INTO applications
        (pilot_name, email, ifc_name, discord_id, claimed_grade, status, lookup_code, lookup_active)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, TRUE)
       RETURNING id, lookup_code, status`,
      [pilot_name.trim(), cleanEmail, cleanIfc, discord_id.trim(), grade, lookupCode]
    );

    const row = result.rows[0];
    return res.status(201).json({ ok: true, id: row.id, application_id: row.lookup_code, status: row.status });
  } catch (err) {
    console.error('apply error:', err);
    return res.status(500).json({
      error: err?.message ? `Database error: ${err.message}` : 'Could not save application.',
    });
  }
}
