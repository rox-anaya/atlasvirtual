import { pool, requireStaff } from './_auth.js';

export default async function handler(req, res) {
  const staff = requireStaff(req, res, ['owner', 'admin']);
  if (!staff) return;

  if (req.method === 'GET') {
    try {
      const { rows } = await pool.query(
        `SELECT duration_mins, pass_percent, max_attempts, rules_text
         FROM exam_config
         WHERE id = 1`
      );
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
        `INSERT INTO exam_config (id, duration_mins, pass_percent, max_attempts, rules_text)
         VALUES (1, $1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE
         SET duration_mins = EXCLUDED.duration_mins,
             pass_percent = EXCLUDED.pass_percent,
             max_attempts = EXCLUDED.max_attempts,
             rules_text = EXCLUDED.rules_text`,
        [
          Number(duration_mins) || 15,
          Number(pass_percent) || 75,
          Number(max_attempts) || 2,
          String(rules_text || ''),
        ]
      );
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('exam POST error:', err);
      return res.status(500).json({ error: 'Could not save exam config.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
