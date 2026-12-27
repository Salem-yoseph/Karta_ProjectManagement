import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { KanbanBoard } from './components/KanbanBoard';
import { MembersModal } from './components/MembersModal';
import { ProjectModal } from './components/ProjectModal';
import { Sidebar } from './components/Sidebar';
import { TaskModal } from './components/TaskModal';
import { ToastContainer } from './components/ToastContainer';
import {
  api,
  ApiError,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from './lib/api';
import { connectSocket, disconnectSocket, getSocket } from './lib/socket';
import type {
  Comment,
  NotificationItem,
  Project,
  ProjectMember,
  Task,
  TaskStatus,
  ToastMessage,
  User,
} from './types';

function computeStatsFromTasks(tasks: Task[]) {
  return {
    total: tasks.length,
    todo: tasks.filter((t) => t.status === 'todo').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    review: tasks.filter((t) => t.status === 'review').length,
    done: tasks.filter((t) => t.status === 'done').length,
  };
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [socketConnected, setSocketConnected] = useState(false);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState<TaskStatus>('todo');
  const [incomingComment, setIncomingComment] = useState<Comment | null>(null);
  const [pendingOpenTaskId, setPendingOpenTaskId] = useState<number | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const activeProjectIdRef = useRef<number | null>(null);

  useEffect(() => {
    activeProjectIdRef.current = activeProjectId;
  }, [activeProjectId]);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const handleLogout = useCallback(() => {
    setStoredToken(null);
    disconnectSocket();
    setUser(null);
    setProjects([]);
    setActiveProjectId(null);
    setTasks([]);
    setNotifications([]);
    setUnreadCount(0);
    setSocketConnected(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleLogout);
  }, [handleLogout]);

  const loadWorkspaceData = useCallback(async () => {
    const [projRes, notifRes] = await Promise.all([
      api.projects.list(),
      api.notifications.list(),
    ]);
    setProjects(projRes.projects);
    setNotifications(notifRes.notifications);
    setUnreadCount(notifRes.unreadCount);

    setActiveProjectId((prev) => {
      if (prev && projRes.projects.some((p) => p.id === prev)) return prev;
      return projRes.projects[0]?.id ?? null;
    });
  }, []);

  // Restore session on mount
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBootstrapping(false);
      return;
    }

    api.auth
      .me()
      .then(async (res) => {
        setUser(res.user);
        await loadWorkspaceData();
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => {
        setBootstrapping(false);
      });
  }, [loadWorkspaceData]);

  // Load tasks when activeProjectId changes
  useEffect(() => {
    if (!user || activeProjectId === null) {
      setTasks([]);
      return;
    }

    let cancelled = false;
    setLoadingTasks(true);
    api.tasks
      .listByProject(activeProjectId)
      .then((res) => {
        if (!cancelled) {
          setTasks(res.tasks);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          pushToast(
            'Unable to load tasks',
            err instanceof ApiError ? err.message : undefined,
            'error'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTasks(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, activeProjectId, pushToast]);

  // Sync project stats when tasks state changes for the active project
  useEffect(() => {
    if (activeProjectId === null) return;
    const stats = computeStatsFromTasks(tasks);
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProjectId ? { ...p, stats } : p))
    );
  }, [tasks, activeProjectId]);

  // Open task modal after switching project from a notification
  useEffect(() => {
    if (pendingOpenTaskId === null || loadingTasks) return;
    const match = tasks.find((t) => t.id === pendingOpenTaskId);
    if (match) {
      setSelectedTaskId(match.id);
      setTaskModalOpen(true);
      setPendingOpenTaskId(null);
    }
  }, [pendingOpenTaskId, loadingTasks, tasks]);

  // Socket.io lifecycle & real-time event listeners
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;

    const socket = connectSocket(token);

    const onConnect = () => {
      setSocketConnected(true);
      if (activeProjectIdRef.current !== null) {
        socket.emit('project:join', { projectId: activeProjectIdRef.current });
      }
    };

    const onDisconnect = () => {
      setSocketConnected(false);
    };

    const onTaskCreated = ({ projectId, task }: { projectId: number; task: Task }) => {
      if (projectId !== activeProjectIdRef.current) return;
      setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [...prev, task]));
    };

    const onTaskUpdated = ({ projectId, task }: { projectId: number; task: Task }) => {
      if (projectId !== activeProjectIdRef.current) return;
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    };

    const onTaskMoved = ({
      projectId,
      tasks: nextTasks,
    }: {
      projectId: number;
      tasks: Task[];
    }) => {
      if (projectId !== activeProjectIdRef.current) return;
      setTasks(nextTasks);
    };

    const onTaskDeleted = ({ projectId, taskId }: { projectId: number; taskId: number }) => {
      if (projectId !== activeProjectIdRef.current) return;
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSelectedTaskId((prevId) => {
        if (prevId === taskId) {
          setTaskModalOpen(false);
          return null;
        }
        return prevId;
      });
    };

    const onCommentCreated = ({
      projectId,
      taskId,
      comment,
    }: {
      projectId: number;
      taskId: number;
      comment: Comment;
    }) => {
      setIncomingComment(comment);
      if (projectId === activeProjectIdRef.current) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId ? { ...t, comment_count: Number(t.comment_count) + 1 } : t
          )
        );
      }
    };

    const onMemberAdded = ({
      projectId,
      member,
    }: {
      projectId: number;
      member: ProjectMember;
    }) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          if (p.members.some((m) => m.id === member.id)) return p;
          return { ...p, members: [...p.members, member] };
        })
      );
    };

    const onMemberRemoved = ({
      projectId,
      userId,
    }: {
      projectId: number;
      userId: number;
    }) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, members: p.members.filter((m) => m.id !== userId) }
            : p
        )
      );
    };

    const onNotificationNew = (notification: NotificationItem) => {
      setNotifications((prev) =>
        prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev]
      );
      setUnreadCount((c) => c + 1);
      pushToast('New Notification', notification.message, 'info');

      if (notification.type === 'member_added') {
        api.projects.list().then((res) => setProjects(res.projects)).catch(() => {});
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('task:created', onTaskCreated);
    socket.on('task:updated', onTaskUpdated);
    socket.on('task:moved', onTaskMoved);
    socket.on('task:deleted', onTaskDeleted);
    socket.on('comment:created', onCommentCreated);
    socket.on('member:added', onMemberAdded);
    socket.on('member:removed', onMemberRemoved);
    socket.on('notification:new', onNotificationNew);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('task:created', onTaskCreated);
      socket.off('task:updated', onTaskUpdated);
      socket.off('task:moved', onTaskMoved);
      socket.off('task:deleted', onTaskDeleted);
      socket.off('comment:created', onCommentCreated);
      socket.off('member:added', onMemberAdded);
      socket.off('member:removed', onMemberRemoved);
      socket.off('notification:new', onNotificationNew);
      disconnectSocket();
    };
  }, [user, pushToast]);

  // Join & leave Socket.io project rooms when activeProjectId changes
  useEffect(() => {
    const socket = getSocket();
    if (!socket || activeProjectId === null) return;
    socket.emit('project:join', { projectId: activeProjectId });

    return () => {
      socket.emit('project:leave', { projectId: activeProjectId });
    };
  }, [activeProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  );

  async function handleAuthenticated(token: string, loggedInUser: User) {
    setStoredToken(token);
    setUser(loggedInUser);
    try {
      await loadWorkspaceData();
    } catch {
      pushToast('Workspace sync warning', 'Could not load all workspace items.', 'error');
    }
  }

  async function handleMoveTask(
    taskId: number,
    targetStatus: TaskStatus,
    targetPosition: number
  ) {
    const previousTasks = tasks;
    const movingTask = tasks.find((t) => t.id === taskId);
    if (!movingTask) return;

    // Optimistic local reorder
    const withoutMoved = tasks.filter((t) => t.id !== taskId);
    const targetColTasks = withoutMoved
      .filter((t) => t.status === targetStatus)
      .sort((a, b) => a.position - b.position || a.id - b.id);

    const clampedIdx = Math.max(0, Math.min(targetPosition, targetColTasks.length));
    const optimisticMoved: Task = { ...movingTask, status: targetStatus, position: clampedIdx };
    targetColTasks.splice(clampedIdx, 0, optimisticMoved);

    const reindexedTarget = targetColTasks.map((t, idx) => ({ ...t, position: idx }));
    const otherTasks = withoutMoved.filter((t) => t.status !== targetStatus);
    setTasks([...otherTasks, ...reindexedTarget]);

    try {
      const res = await api.tasks.move(taskId, { status: targetStatus, position: clampedIdx });
      setTasks(res.tasks);
    } catch (err) {
      setTasks(previousTasks);
      pushToast(
        'Could not move task',
        err instanceof ApiError ? err.message : undefined,
        'error'
      );
    }
  }

  async function handleMarkNotificationRead(id: number) {
    try {
      const res = await api.notifications.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore transient error
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.notifications.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }

  function handleSelectNotification(notification: NotificationItem) {
    if (notification.project_id && projects.some((p) => p.id === notification.project_id)) {
      if (notification.project_id !== activeProjectId) {
        setActiveProjectId(notification.project_id);
        if (notification.task_id) {
          setPendingOpenTaskId(notification.task_id);
        }
      } else if (notification.task_id) {
        const match = tasks.find((t) => t.id === notification.task_id);
        if (match) {
          setSelectedTaskId(match.id);
          setTaskModalOpen(true);
        }
      }
    }
  }

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-teal-700 text-white font-ethiopic text-xl font-bold flex items-center justify-center animate-pulse">
          ካ
        </div>
        <p className="text-sm font-medium text-slate-600">Loading Karta workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen flex bg-stone-50 text-slate-900">
      <Sidebar
        user={user}
        projects={projects}
        activeProjectId={activeProjectId}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectProject={(id) => setActiveProjectId(id)}
        onOpenNewProject={() => setProjectModalOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          user={user}
          project={activeProject}
          socketConnected={socketConnected}
          notifications={notifications}
          unreadCount={unreadCount}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenNewTask={() => {
            setSelectedTaskId(null);
            setDefaultTaskStatus('todo');
            setTaskModalOpen(true);
          }}
          onOpenMembers={() => setMembersModalOpen(true)}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllRead}
          onSelectNotification={handleSelectNotification}
        />

        <main className="flex-1 flex flex-col min-h-0">
          {activeProject ? (
            loadingTasks && tasks.length === 0 ? (
              <div className="flex-1 px-4 sm:px-6 py-5" aria-busy="true" aria-label="Loading Kanban board">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((col) => (
                    <div
                      key={col}
                      className="rounded-2xl border border-slate-200 bg-slate-100/80 p-3.5 space-y-3 min-h-72"
                    >
                      <div className="h-5 w-28 rounded-md bg-slate-200 animate-pulse" />
                      <div className="rounded-xl bg-white p-3.5 space-y-2.5 border border-slate-200/70">
                        <div className="h-4 w-14 rounded bg-slate-200 animate-pulse" />
                        <div className="h-4 w-full rounded bg-slate-200 animate-pulse" />
                        <div className="h-3 w-3/4 rounded bg-slate-100 animate-pulse" />
                      </div>
                      <div className="rounded-xl bg-white p-3.5 space-y-2.5 border border-slate-200/70">
                        <div className="h-4 w-16 rounded bg-slate-200 animate-pulse" />
                        <div className="h-4 w-5/6 rounded bg-slate-200 animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <KanbanBoard
                project={activeProject}
                tasks={tasks}
                onOpenNewTask={(colStatus = 'todo') => {
                  setSelectedTaskId(null);
                  setDefaultTaskStatus(colStatus);
                  setTaskModalOpen(true);
                }}
                onOpenTask={(task) => {
                  setSelectedTaskId(task.id);
                  setTaskModalOpen(true);
                }}
                onMoveTask={handleMoveTask}
              />
            )
          ) : (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md text-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 shadow-2xs">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                  <FolderPlus className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">No project selected</h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Create a new group project to start organizing tasks with your team.
                </p>
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  Create First Project
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      {activeProject && (
        <>
          <TaskModal
            open={taskModalOpen}
            projectId={activeProject.id}
            members={activeProject.members}
            task={selectedTask}
            defaultStatus={defaultTaskStatus}
            incomingComment={incomingComment}
            onClose={() => {
              setTaskModalOpen(false);
              setSelectedTaskId(null);
            }}
            onSaved={(savedTask, allTasks) => {
              const wasExisting = tasks.some((t) => t.id === savedTask.id);
              if (allTasks) {
                setTasks(allTasks);
              } else {
                setTasks((prev) =>
                  wasExisting
                    ? prev.map((t) => (t.id === savedTask.id ? savedTask : t))
                    : [...prev, savedTask]
                );
              }
              pushToast(
                wasExisting ? 'Task updated' : 'Task created',
                `"${savedTask.title}" saved to board.`,
                'success'
              );
            }}
            onDeleted={(deletedId) => {
              setTasks((prev) => prev.filter((t) => t.id !== deletedId));
              pushToast('Task deleted', 'Removed from the project board.', 'info');
            }}
          />

          <MembersModal
            open={membersModalOpen}
            project={activeProject}
            currentUser={user}
            onClose={() => setMembersModalOpen(false)}
            onMemberAdded={(member) => {
              setProjects((prev) =>
                prev.map((p) =>
                  p.id === activeProject.id && !p.members.some((m) => m.id === member.id)
                    ? { ...p, members: [...p.members, member] }
                    : p
                )
              );
              pushToast('Member added', `${member.name} joined ${activeProject.name}.`, 'success');
            }}
            onMemberRemoved={(removedUserId) => {
              setProjects((prev) =>
                prev.map((p) =>
                  p.id === activeProject.id
                    ? { ...p, members: p.members.filter((m) => m.id !== removedUserId) }
                    : p
                )
              );
              pushToast('Member removed', `Updated team access for ${activeProject.name}.`, 'info');
            }}
          />
        </>
      )}

      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onCreated={(newProject) => {
          setProjects((prev) => [newProject, ...prev]);
          setActiveProjectId(newProject.id);
          pushToast('Project created', `"${newProject.name}" is ready for tasks.`, 'success');
        }}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
