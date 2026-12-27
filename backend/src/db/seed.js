import bcrypt from 'bcryptjs';
import { getDb } from './database.js';

function relativeIsoDate(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

export function seedDatabase() {
  const db = getDb();
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0) {
    return;
  }

  const passwordHash = bcrypt.hashSync('Password123!', 10);

  const seedTx = db.transaction(() => {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, avatar_initials)
      VALUES (?, ?, ?, ?, ?)
    `);

    const selamId = insertUser.run(
      'Selam Tesfaye',
      'selam@karta.dev',
      passwordHash,
      'Product Lead',
      'ST'
    ).lastInsertRowid;

    const dawitId = insertUser.run(
      'Dawit Bekele',
      'dawit@karta.dev',
      passwordHash,
      'Full-Stack Engineer',
      'DB'
    ).lastInsertRowid;

    const meronId = insertUser.run(
      'Meron Alemu',
      'meron@karta.dev',
      passwordHash,
      'UI/UX Designer',
      'MA'
    ).lastInsertRowid;

    const insertProject = db.prepare(`
      INSERT INTO projects (name, description, color, owner_id)
      VALUES (?, ?, ?, ?)
    `);

    const launchProjectId = insertProject.run(
      'Karta v1.0 Launch',
      'End-to-end sprint planning, Kanban workflow polish, and team onboarding experience.',
      '#0F766E',
      selamId
    ).lastInsertRowid;

    const apiProjectId = insertProject.run(
      'Realtime Sync & Infrastructure',
      'WebSocket room scaling, optimistic UI reconciliation, and SQLite WAL telemetry.',
      '#C2410C',
      dawitId
    ).lastInsertRowid;

    const insertMember = db.prepare(`
      INSERT INTO project_members (project_id, user_id, role)
      VALUES (?, ?, ?)
    `);

    // Project 1 members
    insertMember.run(launchProjectId, selamId, 'owner');
    insertMember.run(launchProjectId, dawitId, 'admin');
    insertMember.run(launchProjectId, meronId, 'member');

    // Project 2 members
    insertMember.run(apiProjectId, dawitId, 'owner');
    insertMember.run(apiProjectId, selamId, 'member');
    insertMember.run(apiProjectId, meronId, 'member');

    const insertTask = db.prepare(`
      INSERT INTO tasks (project_id, title, description, status, priority, assignee_id, due_date, position, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Project 1 tasks across all 4 columns
    const t1 = insertTask.run(
      launchProjectId,
      'Finalize onboarding empty-state illustrations',
      'Design warm, editorial illustrations for first-time workspaces and empty Kanban columns in light mode.',
      'todo',
      'medium',
      meronId,
      relativeIsoDate(4),
      0,
      selamId
    ).lastInsertRowid;

    insertTask.run(
      launchProjectId,
      'Add keyboard shortcuts for quick task creation',
      'Support pressing "N" on the board to open the Create Task modal and "Esc" to close active dialogs.',
      'todo',
      'low',
      dawitId,
      relativeIsoDate(7),
      1,
      selamId
    );

    const t3 = insertTask.run(
      launchProjectId,
      'Implement drag-and-drop column reordering',
      'Allow dragging task cards smoothly across To Do, In Progress, Review, and Done with accessible move buttons.',
      'in_progress',
      'high',
      dawitId,
      relativeIsoDate(1),
      0,
      selamId
    ).lastInsertRowid;

    insertTask.run(
      launchProjectId,
      'Audit color contrast across priority badges',
      'Ensure Low, Medium, and High priority tags meet WCAG AA contrast ratios on card surfaces.',
      'in_progress',
      'medium',
      meronId,
      relativeIsoDate(2),
      1,
      meronId
    );

    const t5 = insertTask.run(
      launchProjectId,
      'Review real-time notification popover copy',
      'Verify notification messages for task assignments, comments, and workspace invitations are concise and actionable.',
      'review',
      'high',
      selamId,
      relativeIsoDate(0),
      0,
      meronId
    ).lastInsertRowid;

    insertTask.run(
      launchProjectId,
      'Set up JWT authentication & bcrypt hashing',
      'Secure registration, login, and /api/auth/me verification with 7-day signed tokens.',
      'done',
      'high',
      dawitId,
      relativeIsoDate(-2),
      0,
      selamId
    );

    insertTask.run(
      launchProjectId,
      'Define Karta (ካርታ) brand tokens & typography',
      'Establish Inter + Noto Sans Ethiopic font pairing and warm slate/teal palette.',
      'done',
      'medium',
      meronId,
      relativeIsoDate(-4),
      1,
      selamId
    );

    // Project 2 tasks
    insertTask.run(
      apiProjectId,
      'Add Socket.io reconnection state indicator',
      'Display subtle live/reconnecting badge in the board header when WebSocket state changes.',
      'todo',
      'medium',
      dawitId,
      relativeIsoDate(5),
      0,
      dawitId
    );

    const t9 = insertTask.run(
      apiProjectId,
      'Enforce project membership checks on room join',
      'Validate project_members table before allowing sockets to subscribe to project:<id> rooms.',
      'in_progress',
      'high',
      dawitId,
      relativeIsoDate(1),
      0,
      selamId
    ).lastInsertRowid;

    insertTask.run(
      apiProjectId,
      'Benchmark SQLite WAL concurrent read/write throughput',
      'Test simultaneous task moves and comment creation under WAL mode with foreign keys enabled.',
      'review',
      'medium',
      selamId,
      relativeIsoDate(3),
      0,
      dawitId
    );

    insertTask.run(
      apiProjectId,
      'Configure Vite dev proxy for /api and /socket.io',
      'Route frontend API and WebSocket traffic cleanly to localhost:5000 during development.',
      'done',
      'low',
      dawitId,
      relativeIsoDate(-1),
      0,
      dawitId
    );

    const insertComment = db.prepare(`
      INSERT INTO comments (task_id, user_id, content)
      VALUES (?, ?, ?)
    `);

    insertComment.run(
      t3,
      selamId,
      'Make sure users without a mouse can also move tasks between columns using quick action buttons!'
    );
    insertComment.run(
      t3,
      dawitId,
      'Good call—adding both drag-and-drop and left/right column move buttons directly on each card.'
    );
    insertComment.run(
      t5,
      meronId,
      'Updated the unread dot indicator to warm amber so it stands out without feeling noisy.'
    );
    insertComment.run(
      t1,
      selamId,
      'Let us keep the empty state lightweight so new teams immediately notice the "+ Add Task" action.'
    );
    insertComment.run(
      t9,
      dawitId,
      'Socket handshake now verifies the JWT token and checks project_members before joining rooms.'
    );

    const insertNotification = db.prepare(`
      INSERT INTO notifications (user_id, message, type, is_read, project_id, task_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertNotification.run(
      selamId,
      'Meron Alemu moved "Review real-time notification popover copy" to Review',
      'task_moved',
      0,
      launchProjectId,
      t5
    );
    insertNotification.run(
      selamId,
      'Dawit Bekele commented on "Implement drag-and-drop column reordering"',
      'task_comment',
      0,
      launchProjectId,
      t3
    );
    insertNotification.run(
      dawitId,
      'Selam Tesfaye assigned you to "Implement drag-and-drop column reordering"',
      'task_assigned',
      0,
      launchProjectId,
      t3
    );
    insertNotification.run(
      meronId,
      'Selam Tesfaye assigned you to "Finalize onboarding empty-state illustrations"',
      'task_assigned',
      0,
      launchProjectId,
      t1
    );
  });

  seedTx();
}
