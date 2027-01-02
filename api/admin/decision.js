import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const ALLOWED_STATUSES = new Set(['pending', 'accepted', 'on_hold', 'rejected', 'deleted']);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, status, reject_reason, delete_reason, send_webhook } = req.body || {};
    const appId = Number(id);

    if (!Number.isInteger(appId) || appId <= 0 || !ALLOWED_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid decision payload.' });
    }

    const reasonText =
      status === 'deleted'
        ? String(delete_reason || reject_reason || 'Deleted by admin').trim()
        : String(reject_reason || '').trim();

    const result = await pool.query(
      `UPDATE applications
       SET status = $1,
           reject_reason = $2,
           delete_reason = CASE WHEN $1 = 'deleted' THEN $2 ELSE delete_reason END,
           deleted_at = CASE WHEN $1 = 'deleted' THEN NOW() ELSE deleted_at END,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, status, reject_reason, delete_reason, deleted_at`,
      [status, reasonText || null, appId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    // Skip Discord webhook notifications for deleted history moves
    if (status !== 'deleted' && send_webhook && process.env.DISCORD_WEBHOOK_URL) {
      // Optional: keep your existing webhook call here
    }

    return res.status(200).json({ ok: true, application: result.rows[0] });
  } catch (err) {
    console.error('decision error:', err);
    return res.status(500).json({ error: 'Failed to update application status.' });
  }
}
