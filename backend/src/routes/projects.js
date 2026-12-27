import express from 'express';
import { getDb } from '../db/database.js';
import { getProjectMembership, requireAuth } from '../middleware/auth.js';
import { createAndEmitNotification } from '../utils/helpers.js';

const router = express.Router();

const PROJECT_COLORS = [
  '#0F766E',
  '#C2410C',
  '#1D4ED8',
  '#7C3AED',
  '#B45309',
  '#BE123C',
  '#0369A1',
];

function hydrateProject(db, projectId, currentUserId) {
  const project = db
    .prepare(
      `
      SELECT
        p.*,
        u.name AS owner_name,
        u.avatar_initials AS owner_initials,
        pm.role AS my_role
      FROM projects p
      JOIN users u ON u.id = p.owner_id
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      WHERE p.id = ?
      `
    )
    .get(currentUserId, projectId);

  if (!project) return null;

  const members = db
    .prepare(
      `
      SELECT u.id, u.name, u.email, u.role AS title, u.avatar_initials, pm.role AS project_role, pm.joined_at
      FROM project_members pm
      JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ?
      ORDER BY CASE pm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.name ASC
      `
    )
    .all(projectId);

  const statsRow = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END) AS todo,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done
      FROM tasks
      WHERE project_id = ?
      `
    )
    .get(projectId);

  return {
    ...project,
    members,
    stats: {
      total: statsRow?.total || 0,
      todo: statsRow?.todo || 0,
      in_progress: statsRow?.in_progress || 0,
      review: statsRow?.review || 0,
      done: statsRow?.done || 0,
    },
  };
}

router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT p.id
      FROM projects p
      JOIN project_members pm ON pm.project_id = p.id
      WHERE pm.user_id = ?
      ORDER BY p.created_at DESC, p.id DESC
      `
    )
    .all(req.user.id);

  const projects = rows.map((r) => hydrateProject(db, r.id, req.user.id)).filter(Boolean);
  return res.json({ projects });
});

router.post('/', (req, res) => {
  const { name, description, color } = req.body || {};
  const trimmedName = String(name || '').trim();
  const trimmedDesc = String(description || '').trim();
  const chosenColor = /^#[0-9A-Fa-f]{6}$/.test(String(color || '').trim())
    ? String(color).trim()
    : PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)];

  if (trimmedName.length < 2) {
    return res.status(400).json({ error: 'Project name must be at least 2 characters long' });
  }

  const db = getDb();
  const createTx = db.transaction(() => {
    const info = db
      .prepare(
        `
        INSERT INTO projects (name, description, color, owner_id)
        VALUES (?, ?, ?, ?)
        `
      )
      .run(trimmedName, trimmedDesc, chosenColor, req.user.id);

    const projectId = Number(info.lastInsertRowid);
    db.prepare(
      `
      INSERT INTO project_members (project_id, user_id, role)
      VALUES (?, ?, 'owner')
      `
    ).run(projectId, req.user.id);

    return projectId;
  });

  const projectId = createTx();
  const project = hydrateProject(db, projectId, req.user.id);
  return res.status(201).json({ project });
});

router.get('/:id', (req, res) => {
  const projectId = Number(req.params.id);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this project' });
  }

  const db = getDb();
  const hydrated = hydrateProject(db, projectId, req.user.id);
  return res.json({ project: hydrated });
});

router.patch('/:id', (req, res) => {
  const projectId = Number(req.params.id);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership || membership.role !== 'owner') {
    return res.status(403).json({ error: 'Only the project owner can update project settings' });
  }

  const { name, description, color } = req.body || {};
  const nextName = name !== undefined ? String(name).trim() : project.name;
  const nextDesc = description !== undefined ? String(description).trim() : project.description;
  const nextColor =
    color !== undefined && /^#[0-9A-Fa-f]{6}$/.test(String(color).trim())
      ? String(color).trim()
      : project.color;

  if (nextName.length < 2) {
    return res.status(400).json({ error: 'Project name must be at least 2 characters long' });
  }

  const db = getDb();
  db.prepare('UPDATE projects SET name = ?, description = ?, color = ? WHERE id = ?').run(
    nextName,
    nextDesc,
    nextColor,
    projectId
  );

  const hydrated = hydrateProject(db, projectId, req.user.id);
  const io = req.app.get('io');
  if (io) {
    io.to(`project:${projectId}`).emit('project:updated', hydrated);
  }
  return res.json({ project: hydrated });
});

router.delete('/:id', (req, res) => {
  const projectId = Number(req.params.id);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership || membership.role !== 'owner') {
    return res.status(403).json({ error: 'Only the project owner can delete this project' });
  }

  const db = getDb();
  db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${projectId}`).emit('project:deleted', { projectId });
  }
  return res.json({ deleted: true, projectId });
});

router.get('/:id/members', (req, res) => {
  const projectId = Number(req.params.id);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this project' });
  }

  const db = getDb();
  const members = db
    .prepare(
      `
      SELECT u.id, u.name, u.email, u.role AS title, u.avatar_initials, pm.role AS project_role, pm.joined_at
      FROM project_members pm
      JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ?
      ORDER BY CASE pm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.name ASC
      `
    )
    .all(projectId);

  return res.json({ members });
});

router.post('/:id/members', (req, res) => {
  const projectId = Number(req.params.id);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this project' });
  }

  const { email, role } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const memberRole = ['admin', 'member'].includes(role) ? role : 'member';

  if (!normalizedEmail) {
    return res.status(400).json({ error: 'Member email is required' });
  }

  const db = getDb();
  const targetUser = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!targetUser) {
    return res.status(404).json({
      error: `No Karta user found with email "${normalizedEmail}". Ask them to register first.`,
    });
  }

  const existingMember = db
    .prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?')
    .get(projectId, targetUser.id);
  if (existingMember) {
    return res.status(409).json({ error: `${targetUser.name} is already a member of this project` });
  }

  db.prepare(
    `
    INSERT INTO project_members (project_id, user_id, role)
    VALUES (?, ?, ?)
    `
  ).run(projectId, targetUser.id, memberRole);

  const member = db
    .prepare(
      `
      SELECT u.id, u.name, u.email, u.role AS title, u.avatar_initials, pm.role AS project_role, pm.joined_at
      FROM project_members pm
      JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ? AND pm.user_id = ?
      `
    )
    .get(projectId, targetUser.id);

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${projectId}`).emit('member:added', { projectId, member });
  }

  if (targetUser.id !== req.user.id) {
    createAndEmitNotification(io, {
      userId: targetUser.id,
      message: `${req.user.name} added you to project "${project.name}"`,
      type: 'member_added',
      projectId,
    });
  }

  return res.status(201).json({ member });
});

router.delete('/:id/members/:userId', (req, res) => {
  const projectId = Number(req.params.id);
  const targetUserId = Number(req.params.userId);
  const { project, membership } = getProjectMembership(projectId, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  if (!membership) {
    return res.status(403).json({ error: 'You do not have access to this project' });
  }
  if (targetUserId === project.owner_id) {
    return res.status(400).json({ error: 'Project owner cannot be removed' });
  }
  if (membership.role !== 'owner' && req.user.id !== targetUserId) {
    return res.status(403).json({ error: 'Only the project owner can remove other members' });
  }

  const db = getDb();
  const result = db
    .prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?')
    .run(projectId, targetUserId);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Member not found in project' });
  }

  const io = req.app.get('io');
  if (io) {
    io.to(`project:${projectId}`).emit('member:removed', { projectId, userId: targetUserId });
  }

  return res.json({ removed: true, projectId, userId: targetUserId });
});

export default router;
