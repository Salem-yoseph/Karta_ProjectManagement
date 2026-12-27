import { Server } from 'socket.io';
import { config } from '../config.js';
import { getDb } from '../db/database.js';
import { getProjectMembership, verifyToken } from '../middleware/auth.js';

export function setupSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.clientOrigin === '*' ? true : config.clientOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const authToken =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

    if (!authToken) {
      return next(new Error('Authentication required'));
    }

    try {
      const payload = verifyToken(authToken);
      const db = getDb();
      const user = db.prepare('SELECT id, name, email, avatar_initials FROM users WHERE id = ?').get(payload.sub);
      if (!user) {
        return next(new Error('User not found'));
      }
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.user.id}`;
    socket.join(userRoom);

    socket.on('project:join', (payload, ack) => {
      const projectId = Number(typeof payload === 'object' ? payload?.projectId : payload);
      if (!Number.isFinite(projectId)) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Invalid project id' });
        return;
      }

      const { project, membership } = getProjectMembership(projectId, socket.user.id);
      if (!project || !membership) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Access denied' });
        return;
      }

      const roomName = `project:${projectId}`;
      socket.join(roomName);
      if (typeof ack === 'function') ack({ ok: true, room: roomName });
    });

    socket.on('project:leave', (payload) => {
      const projectId = Number(typeof payload === 'object' ? payload?.projectId : payload);
      if (Number.isFinite(projectId)) {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  return io;
}
