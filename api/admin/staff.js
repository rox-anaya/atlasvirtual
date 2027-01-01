import crypto from 'crypto';
import { pool, requireStaff } from './_auth.js';

function makePasswordHash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export default async function handler(req, res) {
  const staff = requireStaff(req, res, ['owner', 'admin']);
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
    if (staff.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can create staff accounts.' });
    }

    const { username, password, role } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    const cleanRole = String(role || 'reviewer').trim().toLowerCase();

    if (!cleanUser || cleanPass.length < 8) {
      return res.status(400).json({ error: 'Username and password (8+ chars) are required.' });
    }
    if (!['admin', 'reviewer'].includes(cleanRole)) {
      return res.status(400).json({ error: 'Role must be admin or reviewer.' });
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

  if (req.method === 'PATCH') {
    if (staff.role !== 'owner') {
      return res.status(403).json({ error: 'Only the owner can modify staff accounts.' });
    }

    const { id, active, role } = req.body || {};
    const staffId = Number(id);
    if (!Number.isInteger(staffId)) {
      return res.status(400).json({ error: 'Valid staff id is required.' });
    }

    const updates = [];
    const values = [];
    let idx = 1;

    if (typeof active === 'boolean') {
      updates.push(`active = $${idx++}`);
      values.push(active);
    }
    if (['admin', 'reviewer'].includes(String(role || '').toLowerCase())) {
      updates.push(`role = $${idx++}`);
      values.push(String(role).toLowerCase());
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No valid changes provided.' });
    }

    values.push(staffId);
    try {
      const { rows } = await pool.query(
        `UPDATE staff_users
         SET ${updates.join(', ')}
         WHERE id = $${idx} AND role <> 'owner'
         RETURNING id, username, role, active, created_at`,
        values
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Staff user not found or cannot modify owner.' });
      }
      return res.status(200).json({ staff: rows[0] });
    } catch (err) {
      console.error('update staff error:', err);
      return res.status(500).json({ error: 'Database error updating staff.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
