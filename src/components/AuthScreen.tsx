import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Layers, Sparkles, Users } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { User } from '../types';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: User) => void;
}

const DEMO_ACCOUNTS = [
  {
    name: 'Selam Tesfaye',
    email: 'selam@karta.dev',
    role: 'Product Lead',
    initials: 'ST',
  },
  {
    name: 'Dawit Bekele',
    email: 'dawit@karta.dev',
    role: 'Full-Stack Engineer',
    initials: 'DB',
  },
  {
    name: 'Meron Alemu',
    email: 'meron@karta.dev',
    role: 'UI/UX Designer',
    initials: 'MA',
  },
];

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('selam@karta.dev');
  const [password, setPassword] = useState('Password123!');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response =
        mode === 'login'
          ? await api.auth.login({ email, password })
          : await api.auth.register({
              name,
              email,
              password,
              role: role.trim() || 'Member',
            });
      onAuthenticated(response.token, response.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password123!');
    setError(null);
    setLoading(true);
    try {
      const response = await api.auth.login({
        email: demoEmail,
        password: 'Password123!',
      });
      onAuthenticated(response.token, response.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="relative overflow-hidden bg-slate-900 text-white lg:w-[46%] p-8 sm:p-12 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl"
        />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-600 flex items-center justify-center shadow-lg shadow-teal-950/50 font-ethiopic text-lg font-bold">
              ካ
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight">Karta</span>
              <span className="ml-2 font-ethiopic text-teal-300 text-lg font-semibold">ካርታ</span>
            </div>
          </div>

          <h1 className="mt-10 text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Map every milestone. Ship together in real time.
          </h1>
          <p className="mt-4 text-slate-300 text-base leading-relaxed max-w-md">
            A collaborative Kanban workspace built for fast-moving product teams. Organize sprints,
            assign teammates, discuss tasks, and stay synced live across every board.
          </p>

          <div className="mt-10 grid gap-4 max-w-md">
            <div className="flex items-start gap-3 rounded-xl bg-white/5 border border-white/10 p-3.5">
              <Layers className="h-5 w-5 text-teal-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Fluid Kanban Boards</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Drag and drop cards across To Do, In Progress, Review, and Done with instant persistence.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-white/5 border border-white/10 p-3.5">
              <Sparkles className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Socket.io Live Synchronization</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  See task moves, comments, and assignment notifications the moment teammates act.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-white/5 border border-white/10 p-3.5">
              <Users className="h-5 w-5 text-indigo-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Scoped Group Workspaces</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Invite members by email, assign clear owners, and track progress per project.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 mt-10 text-xs text-slate-400">
          CodeAlpha Full-Stack Development Internship · Task 3 — Karta (ካርታ)
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
            <div className="flex rounded-xl bg-slate-100 p-1 mb-6" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setEmail('');
                  setPassword('');
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <h2 className="text-xl font-bold text-slate-900">
              {mode === 'login' ? 'Welcome back to Karta' : 'Join your team on Karta'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {mode === 'login'
                ? 'Sign in to access your project boards and notifications.'
                : 'Create your workspace profile in seconds.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Abebe Bikila"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Team Role <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="auth-role"
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="e.g. Backend Engineer"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@karta.dev"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? 'Please wait...' : mode === 'login' ? 'Sign In to Workspace' : 'Create Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* One-click Demo Accounts */}
            <div className="mt-6 pt-5 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2.5">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                  Instant Demo Sign-In
                </span>
                <span className="font-mono-code text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                  Password123!
                </span>
              </div>
              <div className="grid gap-2">
                {DEMO_ACCOUNTS.map((demo) => (
                  <button
                    key={demo.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(demo.email)}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left hover:bg-teal-50/60 hover:border-teal-200 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-7 w-7 rounded-full bg-slate-800 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {demo.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{demo.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {demo.role} · {demo.email}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-teal-700 shrink-0 ml-2">Use</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
