import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(backendDir, '..');

const socketClientEntry = path.join(
  repoRoot,
  'node_modules',
  'socket.io-client',
  'build',
  'esm',
  'index.js'
);
const { io } = await import(pathToFileURL(socketClientEntry).href);

const PORT = 5058;
const BASE_URL = `http://localhost:${PORT}`;
const TEMP_DB = path.join(os.tmpdir(), `karta-e2e-${Date.now()}.sqlite`);

function cleanupTempDb() {
  for (const suffix of ['', '-wal', '-shm']) {
    const filePath = `${TEMP_DB}${suffix}`;
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

cleanupTempDb();

const server = spawn(process.execPath, ['src/server.js'], {
  cwd: backendDir,
  env: { ...process.env, PORT: String(PORT), DB_PATH: TEMP_DB },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForHealth() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // Wait for server startup
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Backend server failed to become healthy within timeout');
}

async function apiReq(pathname, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}/api${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

try {
  // 1. Health check
  const health = await waitForHealth();
  assert.equal(health.status, 'ok');
  console.log('1. Health check passed');

  // 2. Auth: login seeded users & register new user
  const selamLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: { email: 'selam@karta.dev', password: 'Password123!' },
  });
  assert.equal(selamLogin.status, 200);
  assert.ok(selamLogin.data.token);
  const selamToken = selamLogin.data.token;

  const dawitLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: { email: 'dawit@karta.dev', password: 'Password123!' },
  });
  assert.equal(dawitLogin.status, 200);
  const dawitToken = dawitLogin.data.token;
  const dawitId = dawitLogin.data.user.id;

  const reg = await apiReq('/auth/register', {
    method: 'POST',
    body: {
      name: 'Hanna Girma',
      email: 'hanna@karta.dev',
      password: 'Password123!',
      role: 'QA Engineer',
    },
  });
  assert.equal(reg.status, 201);
  const hannaToken = reg.data.token;

  const meRes = await apiReq('/auth/me', { token: hannaToken });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.email, 'hanna@karta.dev');
  console.log('2. Auth register, login, and /me passed');

  // 3. Project scoping, creation, and member invitation by email
  const hannaProjectsBefore = await apiReq('/projects', { token: hannaToken });
  assert.equal(hannaProjectsBefore.status, 200);
  assert.equal(hannaProjectsBefore.data.projects.length, 0);

  const selamProjects = await apiReq('/projects', { token: selamToken });
  assert.equal(selamProjects.status, 200);
  assert.equal(selamProjects.data.projects.length, 2);

  const createdProj = await apiReq('/projects', {
    method: 'POST',
    token: selamToken,
    body: {
      name: 'E2E Verification Project',
      description: 'Temporary E2E project',
      color: '#1D4ED8',
    },
  });
  assert.equal(createdProj.status, 201);
  const newProjId = createdProj.data.project.id;

  const addMember = await apiReq(`/projects/${newProjId}/members`, {
    method: 'POST',
    token: selamToken,
    body: { email: 'hanna@karta.dev', role: 'member' },
  });
  assert.equal(addMember.status, 201);

  const hannaProjectsAfter = await apiReq('/projects', { token: hannaToken });
  assert.equal(hannaProjectsAfter.data.projects.length, 1);
  console.log('3. Project creation, scoping, and member invite passed');

  // 4. Socket.io auth and project room subscription
  const selamSocket = io(BASE_URL, { auth: { token: selamToken } });
  const dawitSocket = io(BASE_URL, { auth: { token: dawitToken } });

  await Promise.all([
    new Promise((resolve) => selamSocket.on('connect', resolve)),
    new Promise((resolve) => dawitSocket.on('connect', resolve)),
  ]);

  await Promise.all([
    new Promise((resolve) => selamSocket.emit('project:join', { projectId: 1 }, resolve)),
    new Promise((resolve) => dawitSocket.emit('project:join', { projectId: 1 }, resolve)),
  ]);
  console.log('4. Socket.io authentication and room join passed');

  // 5. Task creation + assignment notification + live broadcast
  const dawitTaskCreatedP = new Promise((resolve) => dawitSocket.once('task:created', resolve));
  const dawitNotifP = new Promise((resolve) => dawitSocket.once('notification:new', resolve));

  const createTaskRes = await apiReq('/projects/1/tasks', {
    method: 'POST',
    token: selamToken,
    body: {
      title: 'E2E Assigned Task',
      description: 'Verify assignment and real-time sync',
      status: 'todo',
      priority: 'high',
      assignee_id: dawitId,
      due_date: '2027-01-15',
    },
  });
  assert.equal(createTaskRes.status, 201);
  const taskId = createTaskRes.data.task.id;

  const [evCreated, evAssignedNotif] = await Promise.all([dawitTaskCreatedP, dawitNotifP]);
  assert.equal(evCreated.task.id, taskId);
  assert.equal(evAssignedNotif.type, 'task_assigned');
  console.log('5. Task creation, assignment notification, and live broadcast passed');

  // 6. Task editing + column move + live broadcast
  const dawitMovedP = new Promise((resolve) => dawitSocket.once('task:moved', resolve));
  const moveRes = await apiReq(`/tasks/${taskId}/move`, {
    method: 'PATCH',
    token: selamToken,
    body: { status: 'review', position: 0 },
  });
  assert.equal(moveRes.status, 200);
  const evMoved = await dawitMovedP;
  assert.equal(evMoved.task.status, 'review');

  const editRes = await apiReq(`/tasks/${taskId}`, {
    method: 'PATCH',
    token: selamToken,
    body: { title: 'E2E Assigned Task (Updated)', priority: 'medium' },
  });
  assert.equal(editRes.status, 200);
  assert.equal(editRes.data.task.title, 'E2E Assigned Task (Updated)');
  console.log('6. Task editing and Kanban column move passed');

  // 7. Comments + comment notification + live broadcast
  const selamCommentP = new Promise((resolve) => selamSocket.once('comment:created', resolve));
  const selamNotifP = new Promise((resolve) => selamSocket.once('notification:new', resolve));

  const commentRes = await apiReq(`/tasks/${taskId}/comments`, {
    method: 'POST',
    token: dawitToken,
    body: { content: 'Looks good in Review!' },
  });
  assert.equal(commentRes.status, 201);

  const listCommentsRes = await apiReq(`/tasks/${taskId}/comments`, { token: selamToken });
  assert.equal(listCommentsRes.status, 200);
  assert.equal(listCommentsRes.data.comments.length, 1);

  const [evComment, evCommentNotif] = await Promise.all([selamCommentP, selamNotifP]);
  assert.equal(evComment.comment.content, 'Looks good in Review!');
  assert.equal(evCommentNotif.type, 'task_comment');
  console.log('7. Comments and real-time comment notification passed');

  // 8. Notifications list + mark read + read-all
  const selamNotifs = await apiReq('/notifications', { token: selamToken });
  assert.equal(selamNotifs.status, 200);
  assert.ok(selamNotifs.data.unreadCount >= 1);

  const markOne = await apiReq(`/notifications/${selamNotifs.data.notifications[0].id}/read`, {
    method: 'PATCH',
    token: selamToken,
  });
  assert.equal(markOne.status, 200);

  const markAll = await apiReq('/notifications/read-all', {
    method: 'PATCH',
    token: selamToken,
  });
  assert.equal(markAll.status, 200);
  assert.equal(markAll.data.unreadCount, 0);
  console.log('8. Notifications read & read-all passed');

  // 9. Task deletion + live broadcast
  const dawitDeletedP = new Promise((resolve) => dawitSocket.once('task:deleted', resolve));
  const delRes = await apiReq(`/tasks/${taskId}`, { method: 'DELETE', token: selamToken });
  assert.equal(delRes.status, 200);
  const evDeleted = await dawitDeletedP;
  assert.equal(evDeleted.taskId, taskId);
  console.log('9. Task deletion and live broadcast passed');

  selamSocket.disconnect();
  dawitSocket.disconnect();
  console.log('ALL E2E VERIFICATION CHECKS PASSED');
} finally {
  const exited = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await exited;
  cleanupTempDb();
}
