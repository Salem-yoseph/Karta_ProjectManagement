import express from 'express';
import { getDb } from '../db/database.js';
import { getProjectMembership, requireAuth } from '../middleware/auth.js';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  createAndEmitNotification,
  getEnrichedTask,
} from '../utils/helpers.js';

const router = express.Router();

function getProjectTasksEnriched(db, projectId) {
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
      WHERE t.project_id = ?
      ORDER BY t.position ASC, t.id ASC
      `
    )
    .all(projectId);
}

function reindexColumn(db, projectId, status, orderedTaskIds) {
  const updatePos = db.prepare('UPDATE tasks SET position = ? WHERE id = ? AND project_id = ?');
  orderedTaskIds.forEach((id, idx) => {
    updatePos.run(idx, id, projectId);
  });
}

function moveTaskInDb(db, task, targetStatus, targetPosition) {
  const sourceStatus = task.status;
  const projectId = task.project_id;

  const moveTx = db.transaction(() => {
    if (sourceStatus === targetStatus) {
      const siblings = db
        .prepare(
          'SELECT id FROM tasks WHERE project_id = ? AND status = ? AND id != ? ORDER BY position ASC, id ASC'
        )
        .all(projectId, sourceStatus, task.id)
        .map((r) => r.id);

      const clampedPos = Math.max(0, Math.min(targetPosition, siblings.length));
      siblings.splice(clampedPos, 0, task.id);
      reindexColumn(db, projectId, sourceStatus, siblings);
    } else {
      const sourceSiblings = db
        .prepare(
          'SELECT id FROM tasks WHERE project_id = ? AND status = ? AND id != ? ORDER BY position ASC, id ASC'
        )
        .all(projectId, sourceStatus, task.id)
        .map((r) => r.id);

      const targetSiblings = db
        .prepare(
          'SELECT id FROM tasks WHERE project_id = ? AND status = ? AND id != ? ORDER BY position ASC, id ASC'
        )
        .all(projectId, targetStatus, task.id)
        .map((r) => r.id);

      const clampedPos = Math.max(0, Math.min(targetPosition, targetSiblings.length));
      db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(targetStatus, task.id);
      targetSiblings.splice(clampedPos, 0, task.id);

      reindexColumn(db, projectId, sourceStatus, sourceSiblings);
      reindexColumn(db, projectId, targetStatus, targetSiblings);
    }
  });

  moveTx();
}

router.use(requireAuth);

router.get('/projects/:projectId/tasks', (req, res) => {
  const projectId = Number(req.params.projectId);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this project' });
  }

  const db = getDb();
  const tasks = getProjectTasksEnriched(db, projectId);
  return res.json({ tasks });
});

router.post('/projects/:projectId/tasks', (req, res) => {
  const projectId = Number(req.params.projectId);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this project' });
  }

  const { title, description, status, priority, assignee_id, due_date } = req.body || {};
  const trimmedTitle = String(title || '').trim();
  const trimmedDesc = String(description || '').trim();
  const taskStatus = TASK_STATUSES.includes(status) ? status : 'todo';
  const taskPriority = TASK_PRIORITIES.includes(priority) ? priority : 'medium';
  const parsedAssigneeId =
    assignee_id !== undefined && assignee_id !== null && assignee_id !== ''
      ? Number(assignee_id)
      : null;
  const normalizedDueDate =
    due_date !== undefined && due_date !== null && String(due_date).trim() !== ''
      ? String(due_date).trim()
      : null;

  if (trimmedTitle.length < 2) {
    return res.status(400).json({ error: 'Task title must be at least 2 characters long' });
  }

  const db = getDb();
  if (parsedAssigneeId !== null) {
    const assigneeMember = db
      .prepare('SELECT user_id FROM project_members WHERE project_id = ? AND user_id = ?')
      .get(projectId, parsedAssigneeId);
    if (!assigneeMember) {
      return res.status(400).json({ error: 'Assignee must be a member of this project' });
    }
  }

  const maxPosRow = db
    .prepare(
      'SELECT COALESCE(MAX(position), -1) AS maxPos FROM tasks WHERE project_id = ? AND status = ?'
    )
    .get(projectId, taskStatus);
  const nextPosition = Number(maxPosRow.maxPos) + 1;

  const info = db
    .prepare(
      `
      INSERT INTO tasks (project_id, title, description, status, priority, assignee_id, due_date, position, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
    )
    .run(
      projectId,
      trimmedTitle,
      trimmedDesc,
      taskStatus,
      taskPriority,
      parsedAssigneeId,
      normalizedDueDate,
      nextPosition,
      req.user.id
    );

  const task = getEnrichedTask(info.lastInsertRowid);
  const io = req.app.get('io');

  if (io) {
    io.to(`project:${projectId}`).emit('task:created', { projectId, task });
  }

  if (parsedAssigneeId && parsedAssigneeId !== req.user.id) {
    createAndEmitNotification(io, {
      userId: parsedAssigneeId,
      message: `${req.user.name} assigned you to "${task.title}"`,
      type: 'task_assigned',
      projectId,
      taskId: task.id,
    });
  }

  return res.status(201).json({ task });
});

router.patch('/tasks/:id', (req, res) => {
  const taskId = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!existing) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { project, membership } = getProjectMembership(existing.project_id, req.user.id);
  if (!project || !membership) {
    return res.status(403).json({ error: 'You do not have access to this task' });
  }

  const { title, description, status, priority, assignee_id, due_date, position } = req.body || {};

  const nextTitle = title !== undefined ? String(title).trim() : existing.title;
  if (nextTitle.length < 2) {
    return res.status(400).json({ error: 'Task title must be at least 2 characters long' });
  }

  const nextDesc = description !== undefined ? String(description).trim() : existing.description;
  const nextStatus = status !== undefined ? status : existing.status;
  if (!TASK_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid task status' });
  }

  const nextPriority = priority !== undefined ? priority : existing.priority;
  if (!TASK_PRIORITIES.includes(nextPriority)) {
    return res.status(400).json({ error: 'Invalid task priority' });
  }

  let nextAssigneeId = existing.assignee_id;
  if (assignee_id !== undefined) {
    nextAssigneeId =
      assignee_id === null || assignee_id === '' ? null : Number(assignee_id);
    if (nextAssigneeId !== null) {
      const assigneeMember = db
        .prepare('SELECT user_id FROM project_members WHERE project_id = ? AND user_id = ?')
        .get(existing.project_id, nextAssigneeId);
      if (!assigneeMember) {
        return res.status(400).json({ error: 'Assignee must be a member of this project' });
      }
    }
  }

  const nextDueDate =
    due_date !== undefined
      ? due_date === null || String(due_date).trim() === ''
        ? null
        : String(due_date).trim()
      : existing.due_date;

  db.prepare(
    `
    UPDATE tasks
    SET title = ?, description = ?, priority = ?, assignee_id = ?, due_date = ?
    WHERE id = ?
    `
  ).run(nextTitle, nextDesc, nextPriority, nextAssigneeId, nextDueDate, taskId);

  const statusChanged = nextStatus !== existing.status;
  const positionChanged = position !== undefined && Number(position) !== existing.position;

  if (statusChanged || positionChanged) {
    const targetPos =
      position !== undefined && Number.isFinite(Number(position))
        ? Number(position)
        : Number.MAX_SAFE_INTEGER;
    moveTaskInDb(db, existing, nextStatus, targetPos);
  }

  const updatedTask = getEnrichedTask(taskId);
  const allTasks = getProjectTasksEnriched(db, existing.project_id);
  const io = req.app.get('io');

  if (io) {
    if (statusChanged || positionChanged) {
      io.to(`project:${existing.project_id}`).emit('task:moved', {
        projectId: existing.project_id,
        task: updatedTask,
        tasks: allTasks,
      });
    } else {
      io.to(`project:${existing.project_id}`).emit('task:updated', {
        projectId: existing.project_id,
        task: updatedTask,
      });
    }
  }

  if (
    nextAssigneeId &&
    nextAssigneeId !== existing.assignee_id &&
    nextAssigneeId !== req.user.id
  ) {
    createAndEmitNotification(io, {
      userId: nextAssigneeId,
      message: `${req.user.name} assigned you to "${updatedTask.title}"`,
      type: 'task_assigned',
      projectId: existing.project_id,
      taskId,
    });
  }

  return res.json({ task: updatedTask, tasks: allTasks });
});

router.patch('/tasks/:id/move', (req, res) => {
  const taskId = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!existing) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { project, membership } = getProjectMembership(existing.project_id, req.user.id);
  if (!project || !membership) {
    return res.status(403).json({ error: 'You do not have access to this task' });
  }

  const { status, position } = req.body || {};
  const targetStatus = TASK_STATUSES.includes(status) ? status : existing.status;
  const targetPos =
    position !== undefined && Number.isFinite(Number(position))
      ? Number(position)
      : Number.MAX_SAFE_INTEGER;

  moveTaskInDb(db, existing, targetStatus, targetPos);

  const updatedTask = getEnrichedTask(taskId);
  const allTasks = getProjectTasksEnriched(db, existing.project_id);
  const io = req.app.get('io');

  if (io) {
    io.to(`project:${existing.project_id}`).emit('task:moved', {
      projectId: existing.project_id,
      task: updatedTask,
      tasks: allTasks,
    });
  }

  return res.json({ task: updatedTask, tasks: allTasks });
});

router.delete('/tasks/:id', (req, res) => {
  const taskId = Number(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
  if (!existing) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { project, membership } = getProjectMembership(existing.project_id, req.user.id);
  if (!project || !membership) {
    return res.status(403).json({ error: 'You do not have access to this task' });
  }

  const deleteTx = db.transaction(() => {
    db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
    const remaining = db
      .prepare('SELECT id FROM tasks WHERE project_id = ? AND status = ? ORDER BY position ASC, id ASC')
      .all(existing.project_id, existing.status)
      .map((r) => r.id);
    reindexColumn(db, existing.project_id, existing.status, remaining);
  });

  deleteTx();

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${existing.project_id}`).emit('task:deleted', {
      projectId: existing.project_id,
      taskId,
    });
  }

  return res.json({ deleted: true, taskId });
});

export default router;
