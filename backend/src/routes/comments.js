import express from 'express';
import { getDb } from '../db/database.js';
import { getProjectMembership, requireAuth } from '../middleware/auth.js';
import { createAndEmitNotification } from '../utils/helpers.js';

const router = express.Router();

router.use(requireAuth);

router.get('/tasks/:taskId/comments', (req, res) => {
  const taskId = Number(req.params.taskId);
  const db = getDb();
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { project, membership } = getProjectMembership(task.project_id, req.user.id);
  if (!project || !membership) {
    return res.status(403).json({ error: 'You do not have access to this task' });
  }

  const comments = db
    .prepare(
      `
      SELECT
        c.*,
        u.name AS author_name,
        u.email AS author_email,
        u.avatar_initials AS author_initials,
        u.role AS author_role
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.task_id = ?
      ORDER BY c.created_at ASC, c.id ASC
      `
    )
    .all(taskId);

  return res.json({ comments });
});

router.post('/tasks/:taskId/comments', (req, res) => {
  const taskId = Number(req.params.taskId);
  const db = getDb();
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { project, membership } = getProjectMembership(task.project_id, req.user.id);
  if (!project || !membership) {
    return res.status(403).json({ error: 'You do not have access to this task' });
  }

  const content = String(req.body?.content || '').trim();
  if (!content) {
    return res.status(400).json({ error: 'Comment content cannot be empty' });
  }

  const info = db
    .prepare('INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)')
    .run(taskId, req.user.id, content);

  const comment = db
    .prepare(
      `
      SELECT
        c.*,
        u.name AS author_name,
        u.email AS author_email,
        u.avatar_initials AS author_initials,
        u.role AS author_role
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.id = ?
      `
    )
    .get(info.lastInsertRowid);

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${task.project_id}`).emit('comment:created', {
      projectId: task.project_id,
      taskId,
      comment,
    });
  }

  // Notify assignee and creator (if different from commenter)
  const recipients = new Set();
  if (task.assignee_id && task.assignee_id !== req.user.id) {
    recipients.add(task.assignee_id);
  }
  if (task.created_by && task.created_by !== req.user.id) {
    recipients.add(task.created_by);
  }

  for (const recipientId of recipients) {
    createAndEmitNotification(io, {
      userId: recipientId,
      message: `${req.user.name} commented on "${task.title}"`,
      type: 'task_comment',
      projectId: task.project_id,
      taskId,
    });
  }

  return res.status(201).json({ comment });
});

export default router;
