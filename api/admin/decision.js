import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const ALLOWED_STATUSES = new Set(['pending', 'accepted', 'on_hold', 'rejected', 'deleted']);

async function sendDiscordDecisionWebhook(app, status, reason) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || status === 'deleted') return;

  const statusMeta = {
    accepted: { title: 'Application Accepted', color: 0x22c55e },
    on_hold: { title: 'Application On Hold', color: 0x3b82f6 },
    rejected: { title: 'Application Rejected', color: 0xef4444 },
    pending: { title: 'Application Pending', color: 0xfca311 },
  };
  const meta = statusMeta[status] || { title: 'Application Updated', color: 0xfca311 };

  const fields = [
    { name: 'Pilot', value: app.pilot_name || 'Pilot', inline: true },
    { name: 'IFC Name', value: app.ifc_name || '—', inline: true },
    { name: 'Request ID', value: app.lookup_code || String(app.id), inline: true },
    { name: 'Grade', value: String(app.claimed_grade ?? '—'), inline: true },
  ];
  if (reason) {
    fields.push({ name: 'Notes / Reason', value: reason, inline: false });
  }

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      embeds: [
        {
          title: `Atlas Virtual — ${meta.title}`,
          color: meta.color,
          fields,
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  }).catch((err) => console.error('Discord webhook error:', err));
}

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

    if (status === 'deleted' && !reasonText) {
      return res.status(400).json({ error: 'Deletion reason is required.' });
    }

    const result = await pool.query(
      `UPDATE applications
       SET status = $1,
           reject_reason = CASE WHEN $1 = 'deleted' THEN reject_reason ELSE $2 END,
           delete_reason = CASE WHEN $1 = 'deleted' THEN $2 ELSE delete_reason END,
           deleted_at = CASE WHEN $1 = 'deleted' THEN NOW() ELSE deleted_at END,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, pilot_name, email, ifc_name, discord_id, claimed_grade, lookup_code, status, reject_reason, delete_reason, deleted_at`,
      [status, reasonText || null, appId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    const updatedApp = result.rows[0];

    if (status !== 'deleted' && send_webhook !== false) {
      await sendDiscordDecisionWebhook(updatedApp, status, reasonText);
    }

    return res.status(200).json({ ok: true, application: updatedApp });
  } catch (err) {
    console.error('decision error:', err);
    return res.status(500).json({ error: 'Failed to update application status.' });
  }
}
