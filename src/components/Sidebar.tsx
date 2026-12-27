import { FolderKanban, LogOut, Plus, Users, X } from 'lucide-react';
import type { Project, User } from '../types';
import { Avatar } from './ui/Avatar';

interface SidebarProps {
  user: User;
  projects: Project[];
  activeProjectId: number | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectProject: (projectId: number) => void;
  onOpenNewProject: () => void;
  onLogout: () => void;
}

export function Sidebar({
  user,
  projects,
  activeProjectId,
  mobileOpen,
  onCloseMobile,
  onSelectProject,
  onOpenNewProject,
  onLogout,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100 w-72 shrink-0 border-r border-slate-800">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-teal-600 flex items-center justify-center font-ethiopic text-base font-bold text-white shadow-sm">
            ካ
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-base tracking-tight text-white">Karta</span>
              <span className="font-ethiopic text-sm font-semibold text-teal-300">ካርታ</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-none">Project Workspace</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Projects Section */}
      <div className="flex-1 overflow-y-auto px-3 py-5 karta-scroll">
        <div className="flex items-center justify-between px-2 mb-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <FolderKanban className="h-3.5 w-3.5" />
            Group Projects ({projects.length})
          </span>
          <button
            type="button"
            onClick={onOpenNewProject}
            title="Create new project"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs font-medium text-teal-300 hover:bg-teal-600 hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center mt-2">
            <p className="text-xs text-slate-400">No group projects yet.</p>
            <button
              type="button"
              onClick={onOpenNewProject}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-300 hover:text-teal-200 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Create your first project
            </button>
          </div>
        ) : (
          <nav aria-label="Projects" className="space-y-1.5">
            {projects.map((project) => {
              const isActive = project.id === activeProjectId;
              const pct =
                project.stats.total > 0
                  ? Math.round((project.stats.done / project.stats.total) * 100)
                  : 0;

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(project.id);
                    onCloseMobile();
                  }}
                  className={`w-full text-left rounded-xl px-3 py-2.5 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-800 text-white ring-1 ring-teal-500/40 shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: project.color }}
                      />
                      <span className="text-sm font-semibold truncate">{project.name}</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      {project.stats.done}/{project.stats.total}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="h-1.5 flex-1 rounded-full bg-slate-700/80 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: project.color }}
                      />
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                      <Users className="h-3 w-3" />
                      {project.members.length}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* User Footer */}
      <div className="border-t border-slate-800/80 p-3.5 bg-slate-950/40">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar initials={user.avatar_initials} name={user.name} size="md" className="ring-slate-800" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex h-screen sticky top-0">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full">{content}</aside>
        </div>
      )}
    </>
  );
}
