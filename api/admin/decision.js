import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id, status, reject_reason = '', send_webhook = false } = req.body || {};
  const allowed = ['accepted', 'on_hold', 'rejected'];
  if (!id || !allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid decision payload.' });
  }

  const isFinal = status === 'accepted' || status === 'rejected';

  try {
    const { rows } = await pool.query(
      `UPDATE applications
       SET status = $1,
           reject_reason = $2,
           lookup_active = $3,
           lookup_expires_at = CASE WHEN $3 THEN NULL ELSE NOW() END
       WHERE id = $4
       RETURNING id, pilot_name, ifc_name, discord_id, lookup_code, status`,
      [status, reject_reason.trim() || null, !isFinal, id]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    if (send_webhook && process.env.DISCORD_WEBHOOK_URL) {
      const app = rows[0];
      try {
        const resp = await fetch(process.env.DISCORD_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            embeds: [{
              title: `Application ${status.toUpperCase().replace('_', ' ')}`,
              description: `**Pilot:** ${app.pilot_name}\n**IFC:** ${app.ifc_name}\n**ID:** ${app.lookup_code || app.id}${reject_reason ? `\n**Reason:** ${reject_reason}` : ''}`,
              color: status === 'accepted' ? 0x22c55e : status === 'on_hold' ? 0x3b82f6 : 0xef4444,
            }],
          }),
        });
        await pool.query(
          `INSERT INTO webhook_logs (application_id, status_code, ok) VALUES ($1, $2, $3)`,
          [app.id, resp.status, resp.ok]
        ).catch(() => {});
      } catch {}
    }

    return res.status(200).json({ ok: true, application: rows[0] });
  } catch (err) {
    console.error('decision error:', err);
    return res.status(500).json({ error: 'Could not update application.' });
  }
}
