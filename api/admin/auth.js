import {
  pool,
  verifyPassword,
  signSession,
  setSessionCookie,
  clearSessionCookie,
  parseCookies,
  verifySession
} from './_auth.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const cookies = parseCookies(req);
    const session = verifySession(cookies.av_admin_session);
    if (!session) return res.status(401).json({ authenticated: false });
    return res.status(200).json({
      authenticated: true,
      username: session.username,
      role: session.role
    });
  }

  if (req.method === 'DELETE') {
    clearSessionCookie(res);
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (!cleanUser || !cleanPass) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, username, password_hash, role, active
       FROM staff_users
       WHERE LOWER(username) = $1
       LIMIT 1`,
      [cleanUser]
    );

    let role = null;
    let valid = false;

    if (rows.length > 0) {
      const staff = rows[0];
      if (!staff.active) {
        return res.status(403).json({ error: 'Staff account is disabled.' });
      }
      valid = verifyPassword(cleanPass, staff.password_hash);
      role = staff.role;
    } else if (
      cleanUser === 'owner' &&
      process.env.ADMIN_PASSWORD &&
      cleanPass === process.env.ADMIN_PASSWORD
    ) {
      // Bootstrap owner login until staff_users rows are seeded
      valid = true;
      role = 'owner';
    }

    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = signSession({
      username: cleanUser,
      role,
      exp: Date.now() + 1000 * 60 * 60 * 24
    });

    setSessionCookie(res, token);
    return res.status(200).json({ ok: true, username: cleanUser, role });
  } catch (err) {
    console.error('admin auth error:', err);
    return res.status(500).json({ error: 'Authentication error.' });
  }
}
