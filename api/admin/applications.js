import { pool, requireStaff } from './_auth.js';

const VALID_FILTERS = new Set(['pending', 'accepted', 'on_hold', 'rejected', 'deleted']);

export default async function handler(req, res) {
  const staff = requireStaff(req, res, ['owner', 'admin', 'reviewer', 'coo', 'cao']);
  if (!staff) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const statusParam = String(req.query?.status || 'pending').trim();
    const statusFilter = VALID_FILTERS.has(statusParam) ? statusParam : 'pending';

    const result = await pool.query(
      `SELECT *
       FROM applications
       WHERE status = $1
       ORDER BY COALESCE(deleted_at, created_at, NOW()) DESC, id DESC`,
      [statusFilter]
    );

    return res.status(200).json({ applications: result.rows });
  } catch (err) {
    console.error('applications list error:', err);
    return res.status(500).json({ error: 'Failed to load applications.' });
  }
}
