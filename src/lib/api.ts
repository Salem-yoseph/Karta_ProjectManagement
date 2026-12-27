import type {
  Comment,
  NotificationItem,
  Project,
  ProjectMember,
  Task,
  TaskPriority,
  TaskStatus,
  User,
} from '../types';

const TOKEN_KEY = 'karta_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorizedHandler = handler;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && onUnauthorizedHandler && !path.startsWith('/auth/login')) {
      onUnauthorizedHandler();
    }
    throw new ApiError(data?.error || 'Request failed', response.status);
  }

  return data as T;
}

export const api = {
  auth: {
    register(payload: { name: string; email: string; password: string; role?: string }) {
      return request<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    login(payload: { email: string; password: string }) {
      return request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    me() {
      return request<{ user: User }>('/auth/me');
    },
  },
  projects: {
    list() {
      return request<{ projects: Project[] }>('/projects');
    },
    create(payload: { name: string; description?: string; color?: string }) {
      return request<{ project: Project }>('/projects', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    get(projectId: number) {
      return request<{ project: Project }>(`/projects/${projectId}`);
    },
    delete(projectId: number) {
      return request<{ deleted: boolean; projectId: number }>(`/projects/${projectId}`, {
        method: 'DELETE',
      });
    },
    listMembers(projectId: number) {
      return request<{ members: ProjectMember[] }>(`/projects/${projectId}/members`);
    },
    addMember(projectId: number, payload: { email: string; role?: 'admin' | 'member' }) {
      return request<{ member: ProjectMember }>(`/projects/${projectId}/members`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    removeMember(projectId: number, userId: number) {
      return request<{ removed: boolean }>(`/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      });
    },
  },
  tasks: {
    listByProject(projectId: number) {
      return request<{ tasks: Task[] }>(`/projects/${projectId}/tasks`);
    },
    create(
      projectId: number,
      payload: {
        title: string;
        description?: string;
        status?: TaskStatus;
        priority?: TaskPriority;
        assignee_id?: number | null;
        due_date?: string | null;
      }
    ) {
      return request<{ task: Task }>(`/projects/${projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    update(
      taskId: number,
      payload: {
        title?: string;
        description?: string;
        status?: TaskStatus;
        priority?: TaskPriority;
        assignee_id?: number | null;
        due_date?: string | null;
        position?: number;
      }
    ) {
      return request<{ task: Task; tasks: Task[] }>(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    move(taskId: number, payload: { status: TaskStatus; position: number }) {
      return request<{ task: Task; tasks: Task[] }>(`/tasks/${taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    delete(taskId: number) {
      return request<{ deleted: boolean; taskId: number }>(`/tasks/${taskId}`, {
        method: 'DELETE',
      });
    },
  },
  comments: {
    listByTask(taskId: number) {
      return request<{ comments: Comment[] }>(`/tasks/${taskId}/comments`);
    },
    create(taskId: number, content: string) {
      return request<{ comment: Comment }>(`/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
    },
  },
  notifications: {
    list() {
      return request<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications');
    },
    markRead(id: number) {
      return request<{ notification: NotificationItem; unreadCount: number }>(
        `/notifications/${id}/read`,
        { method: 'PATCH' }
      );
    },
    markAllRead() {
      return request<{ success: boolean; unreadCount: number }>('/notifications/read-all', {
        method: 'PATCH',
      });
    },
  },
};
