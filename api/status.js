import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) {
    return res.status(400).json({ error: 'Please enter your email or IFC name.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, pilot_name, ifc_name, claimed_grade, ifc_verified, status, reject_reason, created_at
       FROM applications
       WHERE LOWER(email) = $1 OR LOWER(ifc_name) = $1
       LIMIT 1`,
      [q]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'No application found with that email or IFC name.' });
    }

    const app = rows[0];
    return res.status(200).json({
      id: app.id,
      pilot_name: app.pilot_name,
      ifc_name: app.ifc_name,
      claimed_grade: app.claimed_grade,
      ifc_verified: app.ifc_verified,
      status: app.status,
      reject_reason: app.reject_reason || null,
      created_at: app.created_at
    });
  } catch (err) {
    console.error('status lookup error:', err);
    return res.status(500).json({ error: 'Database error while checking status.' });
  }
}
