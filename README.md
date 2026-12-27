# Karta (ካርታ) — Collaborative Project Management Tool

CodeAlpha Full-Stack Development Internship (**Task 3**): A full-stack Kanban & team collaboration application inspired by Trello and Asana, featuring real-time WebSocket synchronization.

## Tech Stack

- **Backend (`backend/`)**: Node.js, Express.js, SQLite (`better-sqlite3` with WAL mode & foreign keys enabled), Socket.io, `bcryptjs`, JWT (`jsonwebtoken`).
- **Frontend (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, `socket.io-client`, `lucide-react`.

## Setup & Running Locally

```bash
# 1. Install root (frontend) and backend dependencies
npm install
npm --prefix backend install

# 2. (Optional) Copy .env.example to .env and customize secrets
cp .env.example .env

# 3. Run both backend (port 5000) and Vite dev server (port 5173) concurrently
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/socket.io` requests to `http://localhost:5000`.

### Demo Accounts (Seeded Automatically on First Run)

| Name | Email | Password | Role |
| :--- | :--- | :--- | :--- |
| Selam Tesfaye | `selam@karta.dev` | `Password123!` | Product Lead |
| Dawit Bekele | `dawit@karta.dev` | `Password123!` | Full-Stack Engineer |
| Meron Alemu | `meron@karta.dev` | `Password123!` | UI/UX Designer |

## Core Features

- **Authentication**: Register, Sign In, and JWT session verification (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`).
- **Group Projects**: Create and switch between scoped group projects; invite, list, and remove members by email.
- **Kanban Board**: Drag-and-drop cards across **To Do**, **In Progress**, **Review**, and **Done** columns, or use quick column-move buttons and filters (search, priority, assignee).
- **Task Details & Comments**: Create, edit, assign, set due dates/priorities, delete tasks, and post real-time comments inside the Task Detail modal.
- **Live Sync & Notifications**: Socket.io project rooms (`project:<id>`) and per-user notification streams (`user:<id>`) for task assignments, comments, and member invitations.

## Verification & Production Build

```bash
# Type-check & build frontend
npx tsc --noEmit
npm run build

# Run end-to-end API + Socket.io + SQLite verification suite
npm test

# Start production server (serves built dist/ + API + Socket.io)
npm start
```
