import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { Project } from '../types';
import { NativeDialog } from './ui/NativeDialog';

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (project: Project) => void;
}

const COLOR_OPTIONS = [
  '#0F766E',
  '#C2410C',
  '#1D4ED8',
  '#7C3AED',
  '#B45309',
  '#BE123C',
  '#0369A1',
];

export function ProjectModal({ open, onClose, onCreated }: ProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await api.projects.create({ name, description, color });
      setName('');
      setDescription('');
      onCreated(res.project);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create project');
    } finally {
      setSaving(false);
    }
  }

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="project-modal-title" size="sm">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
        <h1 id="project-modal-title" className="text-base font-bold text-slate-900">
          Create Group Project
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close create project dialog"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="project-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Project Name
          </label>
          <input
            id="project-name"
            type="text"
            required
            autoFocus
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Addis Design System"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label htmlFor="project-desc" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Description
          </label>
          <textarea
            id="project-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this team working toward?"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">Project Accent</span>
          <div className="flex items-center gap-2.5">
            {COLOR_OPTIONS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Select color ${hex}`}
                className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                  color === hex ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Creating...' : 'Create Project'}
          </button>
        </div>
      </form>
    </NativeDialog>
  );
}
