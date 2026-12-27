import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Menu,
  Plus,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/date';
import type { NotificationItem, Project, User } from '../types';
import { Avatar } from './ui/Avatar';

interface HeaderProps {
  user: User;
  project: Project | null;
  socketConnected: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  onOpenMobileSidebar: () => void;
  onOpenNewTask: () => void;
  onOpenMembers: () => void;
  onMarkNotificationRead: (id: number) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notification: NotificationItem) => void;
}

export function Header({
  user,
  project,
  socketConnected,
  notifications,
  unreadCount,
  onOpenMobileSidebar,
  onOpenNewTask,
  onOpenMembers,
  onMarkNotificationRead,
  onMarkAllRead,
  onSelectNotification,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Open project sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {project ? (
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: project.color }}
              />
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {project.name}
              </h1>
              <span
                className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  socketConnected
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                }`}
                title={socketConnected ? 'Real-time Socket.io connected' : 'Reconnecting...'}
              >
                {socketConnected ? (
                  <Wifi className="h-3 w-3" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                {socketConnected ? 'Live' : 'Syncing'}
              </span>
            </div>
            {project.description && (
              <p className="hidden md:block text-xs text-slate-500 truncate max-w-xl">
                {project.description}
              </p>
            )}
          </div>
        ) : (
          <h1 className="text-base sm:text-lg font-bold text-slate-900">Karta Workspace</h1>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {project && (
          <>
            {/* Member Avatar Stack */}
            <button
              type="button"
              onClick={onOpenMembers}
              className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Manage project members"
            >
              <div className="flex -space-x-2">
                {project.members.slice(0, 4).map((m) => (
                  <Avatar key={m.id} initials={m.avatar_initials} name={m.name} size="xs" />
                ))}
                {project.members.length > 4 && (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white">
                    +{project.members.length - 4}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium text-slate-700 flex items-center gap-1">
                <UserPlus className="h-3.5 w-3.5 text-slate-500" />
                Team
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenMembers}
              className="sm:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Project members"
            >
              <UserPlus className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Notification Bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-expanded={notifOpen}
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
            className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-30 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Notifications</h2>
                  <p className="text-[11px] text-slate-500">
                    {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 karta-scroll">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-500">
                    No notifications yet. Assignments and comments appear here in real time.
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        if (!notif.is_read) {
                          onMarkNotificationRead(notif.id);
                        }
                        onSelectNotification(notif);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                        notif.is_read ? 'bg-white' : 'bg-amber-50/40'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                          notif.is_read ? 'bg-slate-200' : 'bg-amber-500'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm text-slate-800 leading-snug">
                          {notif.message}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                          {notif.project_name && (
                            <span className="font-medium text-slate-500 truncate max-w-40">
                              {notif.project_name}
                            </span>
                          )}
                          <span>·</span>
                          <span>{formatRelativeTime(notif.created_at)}</span>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {project && (
          <button
            type="button"
            onClick={onOpenNewTask}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New Task</span>
          </button>
        )}

        {/* Current User Profile Pill */}
        <div
          className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200"
          title={`${user.name} (${user.email})`}
        >
          <Avatar initials={user.avatar_initials} name={user.name} size="sm" />
          <div className="leading-tight max-w-28">
            <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
            <p className="text-[10px] text-slate-500 truncate">{user.role}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
