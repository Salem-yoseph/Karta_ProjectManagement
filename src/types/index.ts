export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  avatar_initials: string;
  created_at: string;
}

export interface ProjectMember {
  id: number;
  name: string;
  email: string;
  title: string;
  avatar_initials: string;
  project_role: 'owner' | 'admin' | 'member';
  joined_at: string;
}

export interface ProjectStats {
  total: number;
  todo: number;
  in_progress: number;
  review: number;
  done: number;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  color: string;
  owner_id: number;
  owner_name: string;
  owner_initials: string;
  my_role: 'owner' | 'admin' | 'member';
  created_at: string;
  members: ProjectMember[];
  stats: ProjectStats;
}

export interface Task {
  id: number;
  project_id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: number | null;
  assignee_name: string | null;
  assignee_email: string | null;
  assignee_initials: string | null;
  assignee_role: string | null;
  due_date: string | null;
  position: number;
  created_by: number;
  creator_name: string;
  creator_initials: string;
  comment_count: number;
  created_at: string;
}

export interface Comment {
  id: number;
  task_id: number;
  user_id: number;
  content: string;
  created_at: string;
  author_name: string;
  author_email: string;
  author_initials: string;
  author_role: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  message: string;
  type: string;
  is_read: number;
  project_id: number | null;
  task_id: number | null;
  project_name?: string | null;
  project_color?: string | null;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'info' | 'success' | 'error';
}

export const KANBAN_COLUMNS: {
  id: TaskStatus;
  label: string;
  dotClass: string;
  badgeClass: string;
}[] = [
  {
    id: 'todo',
    label: 'To Do',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-200/80 text-slate-700',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'review',
    label: 'Review',
    dotClass: 'bg-indigo-500',
    badgeClass: 'bg-indigo-100 text-indigo-800',
  },
  {
    id: 'done',
    label: 'Done',
    dotClass: 'bg-teal-600',
    badgeClass: 'bg-teal-100 text-teal-800',
  },
];
