import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const resource = String(req.query?.resource || '').trim();

  try {
    if (resource === 'events_news') {
      const [eventsRes, newsRes] = await Promise.all([
        pool.query(
          `SELECT * FROM events
           WHERE published = TRUE
             AND (schedule_at IS NULL OR schedule_at <= NOW())
           ORDER BY COALESCE(schedule_at, created_at) DESC, id DESC`
        ),
        pool.query(
          `SELECT * FROM news
           WHERE published = TRUE
             AND (schedule_at IS NULL OR schedule_at <= NOW())
           ORDER BY COALESCE(schedule_at, created_at) DESC, id DESC`
        ),
      ]);
      return res.status(200).json({ events: eventsRes.rows, news: newsRes.rows });
    }

    if (resource === 'staff') {
      const { rows } = await pool.query(
        `SELECT * FROM staff_members ORDER BY sort_order ASC, id ASC`
      );
      return res.status(200).json({ staff: rows });
    }

    if (resource === 'roster') {
      const { rows } = await pool.query(
        `SELECT * FROM roster_pilots ORDER BY tier_order ASC, hours DESC, id ASC`
      );
      return res.status(200).json({ pilots: rows });
    }

    if (resource === 'showcase') {
      const { rows } = await pool.query(
        `SELECT * FROM site_showcase WHERE active = TRUE ORDER BY sort_order ASC, id ASC`
      );
      return res.status(200).json({ slides: rows });
    }

    return res.status(400).json({ error: 'Unknown resource.' });
  } catch (err) {
    console.error('public cms error:', err);
    return res.status(500).json({ error: 'Failed to load CMS data.' });
  }
}
