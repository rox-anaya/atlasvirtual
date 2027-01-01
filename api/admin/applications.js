import { pool, requireStaff } from './_auth.js';

async function sendDecisionWebhook(appRow, action) {
  const url =
    action === 'accepted'
      ? process.env.DISCORD_WEBHOOK_EXAM_RESULTS || process.env.DISCORD_WEBHOOK_APPLICATIONS
      : process.env.DISCORD_WEBHOOK_EXAM_FAILURES || process.env.DISCORD_WEBHOOK_APPLICATIONS;

  if (!url) return;

  const payload = {
    embeds: [{
      title: `Application ${action.toUpperCase()} — ${appRow.ifc_name}`,
      color: action === 'accepted' ? 0x10B981 : 0xEF4444,
      fields: [
        { name: 'Pilot', value: appRow.pilot_name, inline: true },
        { name: 'Grade', value: `Grade ${appRow.claimed_grade}`, inline: true },
        { name: 'Reviewed By', value: appRow.reviewed_by || 'Staff', inline: true },
        ...(appRow.reject_reason ? [{ name: 'Reason', value: appRow.reject_reason, inline: false }] : [])
      ],
      timestamp: new Date().toISOString()
    }]
  };

  let statusCode = null;
  let ok = false;

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    statusCode = resp.status;
    ok = resp.ok;
  } catch {
    ok = false;
  }

  await pool.query(
    `INSERT INTO webhook_logs (event_type, payload, status_code, ok)
     VALUES ($1, $2::jsonb, $3, $4)`,
    [`application_${action}`, JSON.stringify(payload), statusCode, ok]
  ).catch(() => {});
}

export default async function handler(req, res) {
  const staff = requireStaff(req, res, ['owner', 'admin', 'reviewer']);
  if (!staff) return;

  if (req.method === 'GET') {
    const statusFilter = String(req.query.status || '').trim().toLowerCase();
    const validStatuses = ['pending', 'accepted', 'rejected', 'completed'];

    try {
      const { rows } = validStatuses.includes(statusFilter)
        ? await pool.query(
            `SELECT * FROM applications WHERE status = $1 ORDER BY created_at DESC LIMIT 200`,
            [statusFilter]
          )
        : await pool.query(`SELECT * FROM applications ORDER BY created_at DESC LIMIT 200`);

      return res.status(200).json({ applications: rows, actor: staff });
    } catch (err) {
      console.error('list applications error:', err);
      return res.status(500).json({ error: 'Database error loading applications.' });
    }
  }

  if (req.method === 'PATCH') {
    const { id, status, reject_reason, notify_discord } = req.body || {};
    const appId = Number(id);
    const nextStatus = String(status || '').trim().toLowerCase();

    if (!Number.isInteger(appId) || !['accepted', 'rejected', 'pending'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Valid id and status are required.' });
    }

    try {
      const { rows } = await pool.query(
        `UPDATE applications
         SET status = $1,
             reject_reason = $2,
             reviewed_by = $3,
             reviewed_at = NOW(),
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [
          nextStatus,
          nextStatus === 'rejected' ? String(reject_reason || 'Did not meet requirements').trim() : null,
          staff.username,
          appId
        ]
      );

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Application not found.' });
      }

      const updated = rows[0];
      if (notify_discord && (nextStatus === 'accepted' || nextStatus === 'rejected')) {
        await sendDecisionWebhook(updated, nextStatus);
      }

      return res.status(200).json({ application: updated });
    } catch (err) {
      console.error('update application error:', err);
      return res.status(500).json({ error: 'Database error updating application.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
