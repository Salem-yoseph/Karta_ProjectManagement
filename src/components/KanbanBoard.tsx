import { useMemo, useState, type DragEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Filter,
  GripVertical,
  MessageSquare,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { getDueDateMeta } from '../lib/date';
import {
  KANBAN_COLUMNS,
  type Project,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types';
import { Avatar } from './ui/Avatar';

interface KanbanBoardProps {
  project: Project;
  tasks: Task[];
  onOpenNewTask: (defaultStatus?: TaskStatus) => void;
  onOpenTask: (task: Task) => void;
  onMoveTask: (taskId: number, targetStatus: TaskStatus, targetPosition: number) => void;
}

const PRIORITY_STYLES: Record<TaskPriority, { label: string; className: string }> = {
  high: {
    label: 'High',
    className: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  medium: {
    label: 'Medium',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  low: {
    label: 'Low',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  },
};

export function KanbanBoard({
  project,
  tasks,
  onOpenNewTask,
  onOpenTask,
  onMoveTask,
}: KanbanBoardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');

  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{ status: TaskStatus; index: number } | null>(null);

  const hasActiveFilter =
    searchQuery.trim() !== '' || priorityFilter !== 'all' || assigneeFilter !== 'all';

  const filteredTasksByColumn = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const map: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      review: [],
      done: [],
    };

    for (const task of tasks) {
      if (query) {
        const hay = `${task.title} ${task.description}`.toLowerCase();
        if (!hay.includes(query)) continue;
      }
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        continue;
      }
      if (assigneeFilter === 'unassigned' && task.assignee_id !== null) {
        continue;
      }
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== 'unassigned' &&
        String(task.assignee_id) !== assigneeFilter
      ) {
        continue;
      }
      map[task.status].push(task);
    }

    for (const col of KANBAN_COLUMNS) {
      map[col.id].sort((a, b) => a.position - b.position || a.id - b.id);
    }
    return map;
  }, [tasks, searchQuery, priorityFilter, assigneeFilter]);

  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const completionPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  function handleDragStart(e: DragEvent<HTMLElement>, taskId: number) {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(taskId));
  }

  function handleDragEnd() {
    setDraggedTaskId(null);
    setDropTarget(null);
  }

  function handleCardDragOver(e: DragEvent<HTMLElement>, status: TaskStatus, cardIndex: number) {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';

    const rect = e.currentTarget.getBoundingClientRect();
    const isAfter = e.clientY > rect.top + rect.height / 2;
    const nextIndex = isAfter ? cardIndex + 1 : cardIndex;

    if (!dropTarget || dropTarget.status !== status || dropTarget.index !== nextIndex) {
      setDropTarget({ status, index: nextIndex });
    }
  }

  function handleColumnDragOver(e: DragEvent<HTMLElement>, status: TaskStatus, count: number) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dropTarget || dropTarget.status !== status) {
      setDropTarget({ status, index: count });
    }
  }

  function handleDrop(e: DragEvent<HTMLElement>, targetStatus: TaskStatus, fallbackIndex: number) {
    e.preventDefault();
    e.stopPropagation();

    const rawId = e.dataTransfer.getData('text/plain');
    const taskId = draggedTaskId ?? Number(rawId);
    if (!Number.isFinite(taskId) || taskId <= 0) {
      handleDragEnd();
      return;
    }

    const draggedTask = tasks.find((t) => t.id === taskId);
    if (!draggedTask) {
      handleDragEnd();
      return;
    }

    let targetIndex =
      dropTarget && dropTarget.status === targetStatus ? dropTarget.index : fallbackIndex;

    // Adjust index when moving downward inside the same unfiltered column
    if (draggedTask.status === targetStatus) {
      const colTasks = filteredTasksByColumn[targetStatus];
      const currentIdx = colTasks.findIndex((t) => t.id === taskId);
      if (currentIdx !== -1 && targetIndex > currentIdx) {
        targetIndex -= 1;
      }
    }

    handleDragEnd();
    onMoveTask(taskId, targetStatus, Math.max(0, targetIndex));
  }

  function moveByStep(task: Task, direction: -1 | 1) {
    const currentIdx = KANBAN_COLUMNS.findIndex((c) => c.id === task.status);
    const nextCol = KANBAN_COLUMNS[currentIdx + direction];
    if (!nextCol) return;
    const targetCount = tasks.filter((t) => t.status === nextCol.id).length;
    onMoveTask(task.id, nextCol.id, targetCount);
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 px-4 sm:px-6 py-5">
      {/* Filter & Metrics Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-52 sm:w-64 sm:flex-none">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400 hidden sm:block" />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              aria-label="Filter by priority"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="all">All priorities</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>

            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              aria-label="Filter by assignee"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 max-w-44"
            >
              <option value="all">All members</option>
              <option value="unassigned">Unassigned</option>
              {project.members.map((member) => (
                <option key={member.id} value={String(member.id)}>
                  {member.name}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPriorityFilter('all');
                setAssigneeFilter('all');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Completion Progress */}
        <div className="flex items-center gap-3 self-start lg:self-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-2xs">
          <div className="text-xs text-slate-500">
            Progress:{' '}
            <span className="font-semibold text-slate-900">
              {doneCount}/{tasks.length}
            </span>{' '}
            done
          </div>
          <div className="w-24 h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <span className="text-xs font-semibold text-teal-700">{completionPct}%</span>
        </div>
      </div>

      {/* 4-Column Kanban Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start flex-1">
        {KANBAN_COLUMNS.map((col, colIndex) => {
          const colTasks = filteredTasksByColumn[col.id];
          const isDropColumn = dropTarget?.status === col.id;

          return (
            <section
              key={col.id}
              aria-label={`${col.label} column`}
              onDragOver={(e) => handleColumnDragOver(e, col.id, colTasks.length)}
              onDrop={(e) => handleDrop(e, col.id, colTasks.length)}
              className={`flex flex-col rounded-2xl border transition-colors min-h-72 ${
                isDropColumn
                  ? 'border-teal-400 bg-teal-50/40'
                  : 'border-slate-200/90 bg-slate-100/75'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-200/70">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${col.dotClass}`} />
                  <h2 className="text-sm font-bold text-slate-800">{col.label}</h2>
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${col.badgeClass}`}
                  >
                    {colTasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNewTask(col.id)}
                  title={`Add task to ${col.label}`}
                  aria-label={`Add task to ${col.label}`}
                  className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {/* Cards List */}
              <div className="p-2.5 space-y-2.5 flex-1">
                {colTasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300/90 bg-white/50 p-5 text-center">
                    <p className="text-xs text-slate-500">
                      {hasActiveFilter ? 'No matching tasks' : `No tasks in ${col.label}`}
                    </p>
                    {!hasActiveFilter && (
                      <button
                        type="button"
                        onClick={() => onOpenNewTask(col.id)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add task
                      </button>
                    )}
                  </div>
                ) : (
                  colTasks.map((task, idx) => {
                    const isDragging = draggedTaskId === task.id;
                    const showDropBefore =
                      isDropColumn && dropTarget?.index === idx && draggedTaskId !== task.id;
                    const showDropAfter =
                      isDropColumn &&
                      idx === colTasks.length - 1 &&
                      dropTarget?.index === colTasks.length &&
                      draggedTaskId !== task.id;

                    const priorityMeta = PRIORITY_STYLES[task.priority];
                    const dueMeta = getDueDateMeta(task.due_date, task.status);
                    const prevCol = KANBAN_COLUMNS[colIndex - 1];
                    const nextCol = KANBAN_COLUMNS[colIndex + 1];

                    return (
                      <div key={task.id} className="space-y-2">
                        {showDropBefore && (
                          <div className="h-1 rounded-full bg-teal-500 mx-1" aria-hidden="true" />
                        )}

                        <article
                          draggable={!hasActiveFilter}
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onDragEnd={handleDragEnd}
                          onDragOver={(e) => handleCardDragOver(e, col.id, idx)}
                          onDrop={(e) => handleDrop(e, col.id, idx)}
                          className={`group rounded-xl border bg-white p-3.5 shadow-2xs transition-all ${
                            isDragging
                              ? 'opacity-45 scale-[0.98] border-teal-400'
                              : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                          }`}
                        >
                          {/* Top Row: Priority + Grip + Quick Column Move */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5">
                              {!hasActiveFilter && (
                                <span
                                  title="Drag card to reorder or move column"
                                  className="text-slate-300 group-hover:text-slate-500 cursor-grab active:cursor-grabbing select-none"
                                >
                                  <GripVertical className="h-4 w-4" />
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${priorityMeta.className}`}
                              >
                                {priorityMeta.label}
                              </span>
                            </div>

                            {/* Accessible Quick Move Buttons */}
                            <div className="flex items-center gap-1">
                              {prevCol && (
                                <button
                                  type="button"
                                  onClick={() => moveByStep(task, -1)}
                                  title={`Move to ${prevCol.label}`}
                                  aria-label={`Move "${task.title}" to ${prevCol.label}`}
                                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {nextCol && (
                                <button
                                  type="button"
                                  onClick={() => moveByStep(task, 1)}
                                  title={`Move to ${nextCol.label}`}
                                  aria-label={`Move "${task.title}" to ${nextCol.label}`}
                                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Card Title & Description (opens modal) */}
                          <button
                            type="button"
                            onClick={() => onOpenTask(task)}
                            className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-md cursor-pointer"
                          >
                            <h3 className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 leading-snug">
                              {task.title}
                            </h3>
                            {task.description && (
                              <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                {task.description}
                              </p>
                            )}
                          </button>

                          {/* Footer: Due Date, Comments, Assignee */}
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              {dueMeta && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                                    dueMeta.tone === 'overdue'
                                      ? 'bg-rose-50 text-rose-700'
                                      : dueMeta.tone === 'soon'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  <Calendar className="h-3 w-3" />
                                  {dueMeta.label}
                                </span>
                              )}

                              <span
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500"
                                title={`${task.comment_count} comment${task.comment_count === 1 ? '' : 's'}`}
                              >
                                <MessageSquare className="h-3 w-3" />
                                {task.comment_count}
                              </span>
                            </div>

                            {task.assignee_id && task.assignee_initials ? (
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Avatar
                                  initials={task.assignee_initials}
                                  name={task.assignee_name || undefined}
                                  size="xs"
                                />
                                <span className="text-[11px] font-medium text-slate-600 truncate max-w-20">
                                  {task.assignee_name?.split(' ')[0]}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                            )}
                          </div>
                        </article>

                        {showDropAfter && (
                          <div className="h-1 rounded-full bg-teal-500 mx-1" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
