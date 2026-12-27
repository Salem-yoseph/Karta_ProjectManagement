import { useState, type FormEvent } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { Project, ProjectMember, User } from '../types';
import { Avatar } from './ui/Avatar';
import { NativeDialog } from './ui/NativeDialog';

interface MembersModalProps {
  open: boolean;
  project: Project;
  currentUser: User;
  onClose: () => void;
  onMemberAdded: (member: ProjectMember) => void;
  onMemberRemoved: (userId: number) => void;
}

const DEMO_SUGGESTIONS = ['selam@karta.dev', 'dawit@karta.dev', 'meron@karta.dev'];

export function MembersModal({
  open,
  project,
  currentUser,
  onClose,
  onMemberAdded,
  onMemberRemoved,
}: MembersModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const memberEmails = new Set(project.members.map((m) => m.email.toLowerCase()));
  const unaddedSuggestions = DEMO_SUGGESTIONS.filter((e) => !memberEmails.has(e));

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const res = await api.projects.addMember(project.id, { email: email.trim(), role });
      setEmail('');
      setSuccess(`Added ${res.member.name} to ${project.name}`);
      onMemberAdded(res.member);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add member');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(member: ProjectMember) {
    setError(null);
    setSuccess(null);
    try {
      await api.projects.removeMember(project.id, member.id);
      onMemberRemoved(member.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove member');
    }
  }

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="members-modal-title" size="sm">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h1 id="members-modal-title" className="text-base font-bold text-slate-900">
            Project Team
          </h1>
          <p className="text-xs text-slate-500">{project.name}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close team dialog"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-6 space-y-5 max-h-[calc(100dvh-8rem)] overflow-y-auto karta-scroll">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-800"
          >
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs sm:text-sm text-teal-800">
            {success}
          </div>
        )}

        {/* Invite Form */}
        <form onSubmit={handleInvite} className="space-y-3">
          <label htmlFor="invite-email" className="block text-xs font-semibold text-slate-700">
            Add Member by Email
          </label>
          <div className="flex gap-2">
            <input
              id="invite-email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@karta.dev"
              className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'member' | 'admin')}
              aria-label="Member role"
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {unaddedSuggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-slate-400">Quick fill:</span>
              {unaddedSuggestions.map((suggested) => (
                <button
                  key={suggested}
                  type="button"
                  onClick={() => setEmail(suggested)}
                  className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                >
                  {suggested}
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Current Members */}
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
            Current Members ({project.members.length})
          </h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
            {project.members.map((member) => {
              const canRemove =
                member.project_role !== 'owner' &&
                (project.my_role === 'owner' || member.id === currentUser.id);

              return (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar initials={member.avatar_initials} name={member.name} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {member.name}
                        {member.id === currentUser.id && (
                          <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        member.project_role === 'owner'
                          ? 'bg-teal-50 text-teal-800'
                          : member.project_role === 'admin'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {member.project_role}
                    </span>
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => handleRemove(member)}
                        title={`Remove ${member.name}`}
                        aria-label={`Remove ${member.name}`}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </NativeDialog>
  );
}
