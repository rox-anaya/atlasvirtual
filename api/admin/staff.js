import crypto from 'crypto';
import { pool, requireStaff } from './_auth.js';

const ALLOWED_ROLES = ['admin', 'reviewer', 'coo', 'cao'];

function makePasswordHash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export default async function handler(req, res) {
  const staff = requireStaff(req, res, ['owner', 'admin', 'coo', 'cao']);
  if (!staff) return;

  if (req.method === 'GET') {
    try {
      const { rows } = await pool.query(
        `SELECT id, username, role, active, created_at
         FROM staff_users
         ORDER BY id ASC`
      );
      return res.status(200).json({ staff: rows });
    } catch (err) {
      console.error('list staff error:', err);
      return res.status(500).json({ error: 'Database error loading staff.' });
    }
  }

  if (req.method === 'POST') {
    if (staff.role !== 'owner' && staff.role !== 'admin') {
      return res.status(403).json({ error: 'Only Lead Admin or Owner can create staff accounts.' });
    }

    const { username, password, role } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    const cleanRole = String(role || 'reviewer').trim().toLowerCase();

    if (!cleanUser || cleanPass.length < 8) {
      return res.status(400).json({ error: 'Username and password (8+ chars) are required.' });
    }
    if (!ALLOWED_ROLES.includes(cleanRole)) {
      return res.status(400).json({ error: 'Invalid role selected.' });
    }

    try {
      const { rows } = await pool.query(
        `INSERT INTO staff_users (username, password_hash, role, active)
         VALUES ($1, $2, $3, TRUE)
         RETURNING id, username, role, active, created_at`,
        [cleanUser, makePasswordHash(cleanPass), cleanRole]
      );
      return res.status(201).json({ staff: rows[0] });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'That staff username already exists.' });
      }
      console.error('create staff error:', err);
      return res.status(500).json({ error: 'Database error creating staff account.' });
    }
  }

  if (req.method === 'DELETE') {
    if (staff.role !== 'owner' && staff.role !== 'admin') {
      return res.status(403).json({ error: 'Only Lead Admin or Owner can remove staff accounts.' });
    }

    const staffId = Number(req.query?.id || req.body?.id);
    if (!Number.isInteger(staffId) || staffId <= 0) {
      return res.status(400).json({ error: 'Valid staff id is required.' });
    }

    try {
      const { rowCount } = await pool.query(
        `DELETE FROM staff_users WHERE id = $1 AND role <> 'owner'`,
        [staffId]
      );
      if (rowCount === 0) {
        return res.status(404).json({ error: 'Staff user not found or cannot remove owner.' });
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('delete staff error:', err);
      return res.status(500).json({ error: 'Database error removing staff.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
