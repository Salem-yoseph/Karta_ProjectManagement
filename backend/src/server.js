import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import authRoutes from './routes/auth.js';
import commentRoutes from './routes/comments.js';
import notificationRoutes from './routes/notifications.js';
import projectRoutes from './routes/projects.js';
import taskRoutes from './routes/tasks.js';
import { setupSocketServer } from './socket/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize SQLite database & seed realistic demo data on first run
getDb();
seedDatabase();

const app = express();
const httpServer = http.createServer(app);
const io = setupSocketServer(httpServer);
app.set('io', io);

app.use(
  cors({
    origin: config.clientOrigin === '*' ? true : config.clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Karta (ካርታ) API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api', taskRoutes);
app.use('/api', commentRoutes);
app.use('/api/notifications', notificationRoutes);

// Serve built frontend in production when dist/ exists
const distPath = path.resolve(__dirname, '..', '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

httpServer.listen(config.port, () => {
  console.log(`Karta (ካርታ) backend listening on http://localhost:${config.port}`);
});
