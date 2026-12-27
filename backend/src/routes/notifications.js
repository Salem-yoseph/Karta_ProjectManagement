import express from 'express';
import { getDb } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const notifications = db
    .prepare(
      `
      SELECT n.*, p.name AS project_name, p.color AS project_color
      FROM notifications n
      LEFT JOIN projects p ON p.id = n.project_id
      WHERE n.user_id = ?
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT 50
      `
    )
    .all(req.user.id);

  const unreadRow = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id);

  return res.json({
    notifications,
    unreadCount: unreadRow?.count || 0,
  });
});

router.patch('/read-all', (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(
    req.user.id
  );
  return res.json({ success: true, unreadCount: 0 });
});

router.patch('/:id/read', (req, res) => {
  const notificationId = Number(req.params.id);
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?')
    .get(notificationId, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Notification not found' });
  }

  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(notificationId);
  const unreadRow = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id);

  return res.json({
    notification: { ...existing, is_read: 1 },
    unreadCount: unreadRow?.count || 0,
  });
});

export default router;
