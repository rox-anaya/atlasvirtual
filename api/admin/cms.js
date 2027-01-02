import { pool, requireStaff } from './_auth.js';

const ALLOWED_RESOURCES = new Set(['events', 'news', 'staff', 'roster', 'showcase']);

function safeIfcUrl(ifcName, customUrl) {
  const cleanUrl = String(customUrl || '').trim();
  if (cleanUrl) return cleanUrl;
  const cleanName = String(ifcName || '').trim().replace(/^@/, '');
  return cleanName ? `https://community.infiniteflight.com/u/${encodeURIComponent(cleanName)}` : 'https://community.infiniteflight.com/';
}

export default async function handler(req, res) {
  const staff = requireStaff(req, res, ['owner', 'admin', 'coo', 'cao']);
  if (!staff) return;

  const resource = String(req.query?.resource || req.body?.resource || '').trim();
  if (!ALLOWED_RESOURCES.has(resource)) {
    return res.status(400).json({ error: 'Invalid CMS resource.' });
  }

  const isLead = staff.role === 'owner' || staff.role === 'admin';
  if ((resource === 'staff' || resource === 'roster' || resource === 'showcase') && !isLead && req.method !== 'GET') {
    return res.status(403).json({ error: 'Lead Admin or Owner permissions required.' });
  }

  try {
    if (req.method === 'GET') {
      const tableMap = {
        events: 'SELECT * FROM events ORDER BY COALESCE(schedule_at, created_at) DESC, id DESC',
        news: 'SELECT * FROM news ORDER BY COALESCE(schedule_at, created_at) DESC, id DESC',
        staff: 'SELECT * FROM staff_members ORDER BY sort_order ASC, id ASC',
        roster: 'SELECT * FROM roster_pilots ORDER BY tier_order ASC, hours DESC, id ASC',
        showcase: 'SELECT * FROM site_showcase ORDER BY sort_order ASC, id ASC',
      };
      const { rows } = await pool.query(tableMap[resource]);
      return res.status(200).json({ items: rows });
    }

    if (req.method === 'POST') {
      const body = req.body || {};

      if (resource === 'events') {
        const { title, description, event_date, event_time, event_type, server_name, banner_url, details_url, schedule_at, published } = body;
        if (!title || !description || !event_date || !banner_url) {
          return res.status(400).json({ error: 'Title, description, date, and banner URL are required.' });
        }
        const { rows } = await pool.query(
          `INSERT INTO events (title, description, event_date, event_time, event_type, server_name, banner_url, details_url, schedule_at, published)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [
            String(title).trim(),
            String(description).trim(),
            String(event_date).trim(),
            String(event_time || '00:00Z').trim(),
            String(event_type || 'Cargo Run').trim(),
            String(server_name || 'Expert Server').trim(),
            String(banner_url).trim(),
            String(details_url || '').trim(),
            schedule_at ? new Date(schedule_at).toISOString() : null,
            published !== false,
          ]
        );
        return res.status(201).json({ ok: true, item: rows[0] });
      }

      if (resource === 'news') {
        const { title, description, banner_url, schedule_at, published } = body;
        if (!title || !description || !banner_url) {
          return res.status(400).json({ error: 'Title, description, and banner URL are required.' });
        }
        const { rows } = await pool.query(
          `INSERT INTO news (title, description, banner_url, schedule_at, published)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [
            String(title).trim(),
            String(description).trim(),
            String(banner_url).trim(),
            schedule_at ? new Date(schedule_at).toISOString() : null,
            published !== false,
          ]
        );
        return res.status(201).json({ ok: true, item: rows[0] });
      }

      if (resource === 'staff') {
        const { name, role, callsign, ifc_name, description, avatar_url, sort_order } = body;
        if (!name || !role || !callsign || !ifc_name || !description) {
          return res.status(400).json({ error: 'Name, role, callsign, IFC username, and description are required.' });
        }
        const { rows } = await pool.query(
          `INSERT INTO staff_members (name, role, callsign, ifc_name, description, avatar_url, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [
            String(name).trim(),
            String(role).trim(),
            String(callsign).trim(),
            String(ifc_name).trim().replace(/^@/, ''),
            String(description).trim(),
            String(avatar_url || '').trim(),
            Number.isFinite(Number(sort_order)) ? Number(sort_order) : 99,
          ]
        );
        return res.status(201).json({ ok: true, item: rows[0] });
      }

      if (resource === 'roster') {
        const { callsign, nickname, rank, hours, status, pfp_url, ifc_name, ifc_link, tier_order } = body;
        if (!callsign || !nickname || !rank || !ifc_name) {
          return res.status(400).json({ error: 'Callsign, nickname, rank, and IFC username are required.' });
        }
        const cleanIfc = String(ifc_name).trim().replace(/^@/, '');
        const { rows } = await pool.query(
          `INSERT INTO roster_pilots (callsign, nickname, rank, hours, status, pfp_url, ifc_name, ifc_link, tier_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [
            String(callsign).trim(),
            String(nickname).trim(),
            String(rank).trim(),
            Number(hours) || 0,
            status === 'Reserve' ? 'Reserve' : 'Active',
            String(pfp_url || 'https://res.cloudinary.com/dsfwafyc2/image/upload/v1780495041/37f3e52b91642d95767657ab3ace6386_1_dba2wp.jpg').trim(),
            cleanIfc,
            safeIfcUrl(cleanIfc, ifc_link),
            Number.isFinite(Number(tier_order)) ? Number(tier_order) : 200,
          ]
        );
        return res.status(201).json({ ok: true, item: rows[0] });
      }

      if (resource === 'showcase') {
        const { image_url, caption, sort_order, active } = body;
        if (!image_url) {
          return res.status(400).json({ error: 'Image URL is required.' });
        }
        const { rows } = await pool.query(
          `INSERT INTO site_showcase (image_url, caption, sort_order, active)
           VALUES ($1,$2,$3,$4) RETURNING *`,
          [
            String(image_url).trim(),
            String(caption || '').trim(),
            Number.isFinite(Number(sort_order)) ? Number(sort_order) : 99,
            active !== false,
          ]
        );
        return res.status(201).json({ ok: true, item: rows[0] });
      }
    }

    if (req.method === 'PATCH') {
      const body = req.body || {};

      // Shuffle staff card order on demand
      if (resource === 'staff' && body.action === 'shuffle') {
        const { rows: current } = await pool.query('SELECT id FROM staff_members ORDER BY id ASC');
        const ids = current.map((r) => r.id);
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        for (let idx = 0; idx < ids.length; idx++) {
          await pool.query('UPDATE staff_members SET sort_order = $1 WHERE id = $2', [idx + 1, ids[idx]]);
        }
        return res.status(200).json({ ok: true });
      }

      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid id is required.' });
      }

      if (resource === 'events') {
        const { title, description, event_date, event_time, event_type, server_name, banner_url, details_url, schedule_at, published } = body;
        const { rows } = await pool.query(
          `UPDATE events
           SET title = COALESCE($1, title),
               description = COALESCE($2, description),
               event_date = COALESCE($3, event_date),
               event_time = COALESCE($4, event_time),
               event_type = COALESCE($5, event_type),
               server_name = COALESCE($6, server_name),
               banner_url = COALESCE($7, banner_url),
               details_url = COALESCE($8, details_url),
               schedule_at = $9,
               published = COALESCE($10, published),
               updated_at = NOW()
           WHERE id = $11 RETURNING *`,
          [title, description, event_date, event_time, event_type, server_name, banner_url, details_url, schedule_at ? new Date(schedule_at).toISOString() : null, published, id]
        );
        return res.status(200).json({ ok: true, item: rows[0] });
      }

      if (resource === 'news') {
        const { title, description, banner_url, schedule_at, published } = body;
        const { rows } = await pool.query(
          `UPDATE news
           SET title = COALESCE($1, title),
               description = COALESCE($2, description),
               banner_url = COALESCE($3, banner_url),
               schedule_at = $4,
               published = COALESCE($5, published),
               updated_at = NOW()
           WHERE id = $6 RETURNING *`,
          [title, description, banner_url, schedule_at ? new Date(schedule_at).toISOString() : null, published, id]
        );
        return res.status(200).json({ ok: true, item: rows[0] });
      }

      if (resource === 'staff') {
        const { name, role, callsign, ifc_name, description, avatar_url, sort_order } = body;
        const cleanIfc = ifc_name ? String(ifc_name).trim().replace(/^@/, '') : null;
        const { rows } = await pool.query(
          `UPDATE staff_members
           SET name = COALESCE($1, name),
               role = COALESCE($2, role),
               callsign = COALESCE($3, callsign),
               ifc_name = COALESCE($4, ifc_name),
               description = COALESCE($5, description),
               avatar_url = COALESCE($6, avatar_url),
               sort_order = COALESCE($7, sort_order)
           WHERE id = $8 RETURNING *`,
          [name, role, callsign, cleanIfc, description, avatar_url, sort_order !== undefined ? Number(sort_order) : null, id]
        );
        return res.status(200).json({ ok: true, item: rows[0] });
      }

      if (resource === 'roster') {
        const { callsign, nickname, rank, hours, status, pfp_url, ifc_name, ifc_link, tier_order } = body;
        const cleanIfc = ifc_name ? String(ifc_name).trim().replace(/^@/, '') : null;
        const { rows } = await pool.query(
          `UPDATE roster_pilots
           SET callsign = COALESCE($1, callsign),
               nickname = COALESCE($2, nickname),
               rank = COALESCE($3, rank),
               hours = COALESCE($4, hours),
               status = COALESCE($5, status),
               pfp_url = COALESCE($6, pfp_url),
               ifc_name = COALESCE($7, ifc_name),
               ifc_link = COALESCE($8, ifc_link),
               tier_order = COALESCE($9, tier_order),
               updated_at = NOW()
           WHERE id = $10 RETURNING *`,
          [callsign, nickname, rank, hours !== undefined ? Number(hours) : null, status, pfp_url, cleanIfc, ifc_link, tier_order !== undefined ? Number(tier_order) : null, id]
        );
        return res.status(200).json({ ok: true, item: rows[0] });
      }

      if (resource === 'showcase') {
        const { image_url, caption, sort_order, active } = body;
        const { rows } = await pool.query(
          `UPDATE site_showcase
           SET image_url = COALESCE($1, image_url),
               caption = COALESCE($2, caption),
               sort_order = COALESCE($3, sort_order),
               active = COALESCE($4, active)
           WHERE id = $5 RETURNING *`,
          [image_url, caption, sort_order !== undefined ? Number(sort_order) : null, active, id]
        );
        return res.status(200).json({ ok: true, item: rows[0] });
      }
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query?.id || req.body?.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid id is required.' });
      }
      const tableMap = {
        events: 'events',
        news: 'news',
        staff: 'staff_members',
        roster: 'roster_pilots',
        showcase: 'site_showcase',
      };
      const { rowCount } = await pool.query(`DELETE FROM ${tableMap[resource]} WHERE id = $1`, [id]);
      if (rowCount === 0) return res.status(404).json({ error: 'Record not found.' });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('admin cms error:', err);
    return res.status(500).json({ error: err.message || 'CMS operation failed.' });
  }
}
