import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const { rows } = await pool.query(`SELECT duration_mins, pass_percent, max_attempts, rules_text FROM exam_config WHERE id = 1`);
      return res.status(200).json(rows[0] || {});
    } catch (err) {
      console.error('exam GET error:', err);
      return res.status(500).json({ error: 'Could not load exam config.' });
    }
  }

  if (req.method === 'POST') {
    const { duration_mins, pass_percent, max_attempts, rules_text } = req.body || {};
    try {
      await pool.query(
        `UPDATE exam_config
         SET duration_mins = $1,
             pass_percent = $2,
             max_attempts = $3,
             rules_text = $4,
             updated_at = NOW()
         WHERE id = 1`,
        [Number(duration_mins) || 15, Number(pass_percent) || 75, Number(max_attempts) || 2, String(rules_text || '')]
      );
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('exam POST error:', err);
      return res.status(500).json({ error: 'Could not save exam config.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
