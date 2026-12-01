import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import type { RootState } from '../store';
import { useLoginMutation, useRegisterMutation } from '../store/apiSlice';
import { setCredentials } from '../store/authSlice';

const DEMO_ACCOUNTS = [
  { name: 'Alex Rivera', role: 'Engineering Lead', email: 'alex@tasksync.io', color: '#6366f1' },
  { name: 'Maya Chen', role: 'Staff Frontend', email: 'maya@tasksync.io', color: '#ec4899' },
];

export const LoginPage: React.FC = () => {
  const token = useSelector((s: RootState) => s.auth.token);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/board';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('alex@tasksync.io');
  const [password, setPassword] = useState('Password123!');
  const [role, setRole] = useState('Software Engineer');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [login, { isLoading: isLoggingIn }] = useLoginMutation();
  const [register, { isLoading: isRegistering }] = useRegisterMutation();

  if (token) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res =
        mode === 'login'
          ? await login({ email, password }).unwrap()
          : await register({ name, email, password, role }).unwrap();

      dispatch(setCredentials(res));
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const apiErr = err as { data?: { error?: { message?: string } } };
      setErrorMsg(apiErr?.data?.error?.message || 'Authentication failed. Please check your details.');
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setErrorMsg(null);
    try {
      const res = await login({ email: demoEmail, password: 'Password123!' }).unwrap();
      dispatch(setCredentials(res));
      navigate(from, { replace: true });
    } catch {
      setErrorMsg('Demo login failed. Ensure the TaskSync API server is running.');
    }
  };

  const isBusy = isLoggingIn || isRegistering;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 shadow-2xl md:grid-cols-2">
        {/* Left Brand Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-950/90 via-slate-900 to-slate-950 p-8">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-white shadow-lg shadow-indigo-500/30">
                TS
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white">TaskSync</h1>
                <p className="text-xs text-indigo-300">Real-Time Project Dashboard</p>
              </div>
            </div>

            <h2 className="mt-8 text-2xl font-bold leading-snug text-white">
              Collaborate live across Kanban boards, sprint analytics, and executive exports.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Powered by React, TypeScript, Redux Toolkit (RTK Query), Socket.io optimistic sync, and ApexCharts.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Instant Demo Access
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={isBusy}
                  onClick={() => quickLogin(acc.email)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-left transition hover:border-indigo-500/50 hover:bg-slate-800/80 disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: acc.color }}
                    >
                      {acc.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white">{acc.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {acc.role} • {acc.email}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-8">
          <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'login' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                setEmail('');
                setPassword('');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'register'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300" htmlFor="auth-name">
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Lee"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300" htmlFor="auth-role">
                    Role
                  </label>
                  <input
                    id="auth-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Software Engineer"
                    className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="auth-email">
                Work Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@tasksync.io"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300" htmlFor="auth-password">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-9 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {isBusy
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In to Workspace'
                : 'Create Workspace Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
