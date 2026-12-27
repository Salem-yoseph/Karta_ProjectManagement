import express from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/database.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { computeInitials, sanitizeUser } from '../utils/helpers.js';

const router = express.Router();

router.post('/register', (req, res) => {
  const { name, email, password, role } = req.body || {};

  const trimmedName = String(name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');
  const trimmedRole = String(role || 'Member').trim() || 'Member';

  if (trimmedName.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters long' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address' });
  }
  if (rawPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const passwordHash = bcrypt.hashSync(rawPassword, 10);
  const initials = computeInitials(trimmedName);

  const info = db
    .prepare(
      `
      INSERT INTO users (name, email, password_hash, role, avatar_initials)
      VALUES (?, ?, ?, ?, ?)
      `
    )
    .run(trimmedName, normalizedEmail, passwordHash, trimmedRole, initials);

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const user = sanitizeUser(userRow);
  const token = signToken(user);

  return res.status(201).json({ token, user });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!normalizedEmail || !rawPassword) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const db = getDb();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!userRow || !bcrypt.compareSync(rawPassword, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const user = sanitizeUser(userRow);
  const token = signToken(user);

  return res.json({ token, user });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
