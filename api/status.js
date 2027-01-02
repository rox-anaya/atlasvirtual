import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const code = String(req.query.id || '').trim().toUpperCase();
  const ifcName = String(req.query.ifc_name || '').trim().toLowerCase();

  if (!code || !ifcName) {
    return res.status(400).json({ error: 'Please provide both IFC Name and Request ID.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT pilot_name, lookup_code, status, lookup_active, reject_reason
       FROM applications
       WHERE UPPER(lookup_code) = $1
         AND LOWER(ifc_name) = $2
       ORDER BY id DESC
       LIMIT 1`,
      [code, ifcName]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'No matching application found for that IFC Name and Request ID.' });
    }

    const app = rows[0];

    if (app.status === 'deleted') {
      return res.status(404).json({
        error: 'This user is no longer available.',
        status: 'deleted',
      });
    }

    if (app.status === 'rejected') {
      return res.status(410).json({
        error: 'This Request ID has expired because your application was rejected.',
        status: 'rejected',
      });
    }

    return res.status(200).json({
      pilot_name: app.pilot_name,
      application_id: app.lookup_code,
      status: app.status,
      reject_reason: app.reject_reason || null,
    });
  } catch (err) {
    console.error('status error:', err);
    return res.status(500).json({ error: 'Could not check status.' });
  }
}
