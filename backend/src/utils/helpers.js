import { getDb } from '../db/database.js';

export const TASK_STATUSES = ['todo', 'in_progress', 'review', 'done'];
export const TASK_PRIORITIES = ['low', 'medium', 'high'];

export function computeInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'KT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash: _ignored, ...safeUser } = row;
  return safeUser;
}

export function getEnrichedTask(taskId) {
  const db = getDb();
  return db
    .prepare(
      `
      SELECT
        t.*,
        a.name AS assignee_name,
        a.email AS assignee_email,
        a.avatar_initials AS assignee_initials,
        a.role AS assignee_role,
        c.name AS creator_name,
        c.avatar_initials AS creator_initials,
        (SELECT COUNT(*) FROM comments cm WHERE cm.task_id = t.id) AS comment_count
      FROM tasks t
      LEFT JOIN users a ON a.id = t.assignee_id
      LEFT JOIN users c ON c.id = t.created_by
      WHERE t.id = ?
      `
    )
    .get(taskId);
}

export function createAndEmitNotification(
  io,
  { userId, message, type = 'info', projectId = null, taskId = null }
) {
  if (!userId) return null;
  const db = getDb();
  const result = db
    .prepare(
      `
      INSERT INTO notifications (user_id, message, type, is_read, project_id, task_id)
      VALUES (?, ?, ?, 0, ?, ?)
      `
    )
    .run(userId, message, type, projectId, taskId);

  const notification = db
    .prepare('SELECT * FROM notifications WHERE id = ?')
    .get(result.lastInsertRowid);

  if (io && notification) {
    io.to(`user:${userId}`).emit('notification:new', notification);
  }

  return notification;
}
