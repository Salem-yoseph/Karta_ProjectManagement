import { useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, Send, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatRelativeTime } from '../lib/date';
import {
  KANBAN_COLUMNS,
  type Comment,
  type ProjectMember,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../types';
import { Avatar } from './ui/Avatar';
import { NativeDialog } from './ui/NativeDialog';

interface TaskModalProps {
  open: boolean;
  projectId: number;
  members: ProjectMember[];
  task: Task | null;
  defaultStatus: TaskStatus;
  incomingComment: Comment | null;
  onClose: () => void;
  onSaved: (task: Task, allTasks?: Task[]) => void;
  onDeleted: (taskId: number) => void;
}

export function TaskModal({
  open,
  projectId,
  members,
  task,
  defaultStatus,
  incomingComment,
  onClose,
  onSaved,
  onDeleted,
}: TaskModalProps) {
  const isEdit = task !== null;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setCommentText('');

    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(task.status);
      setPriority(task.priority);
      setAssigneeId(task.assignee_id ? String(task.assignee_id) : '');
      setDueDate(task.due_date || '');

      setLoadingComments(true);
      api.comments
        .listByTask(task.id)
        .then((res) => setComments(res.comments))
        .catch(() => setComments([]))
        .finally(() => setLoadingComments(false));
    } else {
      setTitle('');
      setDescription('');
      setStatus(defaultStatus);
      setPriority('medium');
      setAssigneeId('');
      setDueDate('');
      setComments([]);
    }
  }, [open, task, defaultStatus]);

  useEffect(() => {
    if (!open || !task || !incomingComment) return;
    if (incomingComment.task_id !== task.id) return;
    setComments((prev) =>
      prev.some((c) => c.id === incomingComment.id) ? prev : [...prev, incomingComment]
    );
  }, [open, task, incomingComment]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assignee_id: assigneeId ? Number(assigneeId) : null,
      due_date: dueDate || null,
    };

    try {
      if (isEdit && task) {
        const res = await api.tasks.update(task.id, payload);
        onSaved(res.task, res.tasks);
      } else {
        const res = await api.tasks.create(projectId, payload);
        onSaved(res.task);
      }
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save task');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!task) return;
    setDeleting(true);
    setError(null);
    try {
      await api.tasks.delete(task.id);
      onDeleted(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete task');
    } finally {
      setDeleting(false);
    }
  }

  async function handlePostComment(e: FormEvent) {
    e.preventDefault();
    if (!task || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await api.comments.create(task.id, commentText.trim());
      setComments((prev) =>
        prev.some((c) => c.id === res.comment.id) ? prev : [...prev, res.comment]
      );
      setCommentText('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post comment');
    } finally {
      setPostingComment(false);
    }
  }

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="task-modal-title">
      <div className="flex flex-col max-h-[calc(100dvh-2rem)]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h1 id="task-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
            {isEdit ? 'Task Details' : 'Create New Task'}
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-6 karta-scroll">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <form id="task-form" onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="task-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Task Title
              </label>
              <input
                id="task-title"
                type="text"
                required
                autoFocus
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Implement WebSocket room validation"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="task-status" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Column Status
                </label>
                <select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {KANBAN_COLUMNS.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="task-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div>
                <label htmlFor="task-assignee" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Assignee
                </label>
                <select
                  id="task-assignee"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  <option value="">Unassigned</option>
                  {members.map((member) => (
                    <option key={member.id} value={String(member.id)}>
                      {member.name} ({member.project_role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="task-due" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Due Date
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="task-desc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description
              </label>
              <textarea
                id="task-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add acceptance criteria, links, or context for your teammates..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </form>

          {/* Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            {isEdit ? (
              <div className="flex items-center gap-2">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Task
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                    >
                      {deleting ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Keep
                    </button>
                  </>
                )}
              </div>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="task-form"
                disabled={saving}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>

          {/* Comments Thread (Edit / Detail mode) */}
          {isEdit && task && (
            <section className="pt-4 border-t border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                <MessageSquare className="h-4 w-4 text-teal-700" />
                Comments ({comments.length})
              </h2>

              <div className="space-y-3 mb-4 max-h-56 overflow-y-auto pr-1 karta-scroll">
                {loadingComments ? (
                  <p className="text-xs text-slate-500 py-2">Loading comments...</p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No comments yet. Start the discussion with your team.
                  </p>
                ) : (
                  comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/70 p-3"
                    >
                      <Avatar
                        initials={comment.author_initials}
                        name={comment.author_name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {comment.author_name}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatRelativeTime(comment.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handlePostComment} className="flex items-end gap-2">
                <label htmlFor="new-comment" className="sr-only">
                  Add a comment
                </label>
                <textarea
                  id="new-comment"
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  Post
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </NativeDialog>
  );
}
