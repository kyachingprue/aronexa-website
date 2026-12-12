import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  Check,
  Eye,
  EyeOff,
  Plane,
  Shield,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch } from '../store/hooks.ts';
import { setCredentials, type ClientUser } from '../store/slices/authSlice.ts';
import type { UserRole } from '../lib/auth-server.ts';

function roleToDashboardPath(role: UserRole): string {
  switch (role) {
    case 'AGENT':
      return '/dashboard/agent';
    case 'OPERATOR':
      return '/dashboard/operator';
    case 'SUPPORT':
      return '/dashboard/support';
    case 'ADMIN':
      return '/dashboard/admin';
    default:
      return '/dashboard/passenger';
  }
}

function postLoginPath(state: unknown, user: ClientUser): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return roleToDashboardPath(user.role);
  }
  const destination = state.from;
  if (typeof destination !== 'string') return roleToDashboardPath(user.role);

  const match = /^\/dashboard\/(passenger|agent|operator|support|admin)(?:\/[A-Za-z0-9._~-]+)*$/.exec(
    destination
  );
  if (!match || (user.role !== 'ADMIN' && match[1] !== user.role.toLowerCase())) {
    return roleToDashboardPath(user.role);
  }
  return destination;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const completeSignIn = (user: ClientUser, token: string) => {
    dispatch(setCredentials({ user, token }));
    toast.success(`Signed in as ${user.name} (${user.role})`);
    navigate(postLoginPath(location.state, user));
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Login failed');
      completeSignIn(json.user, json.token);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 grid grid-cols-1 gap-8 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-10 items-start">
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to AeroNexa
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Access your passenger bookings, agency desk, airline fleet, or platform console.
          </p>
        </div>

        <form onSubmit={handlePasswordLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Password</label>
              <Link to="/forgot-password" className="text-xs text-sky-600 dark:text-sky-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={passwordVisible ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setPasswordVisible((visible) => !visible)}
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                aria-pressed={passwordVisible}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
              >
                {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 text-sm font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-xs text-center text-slate-500 dark:text-slate-400">
          New to AeroNexa?{' '}
          <Link to="/register" className="font-semibold text-sky-600 dark:text-sky-400 hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      {/* Role Demo Access Panel */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-8 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Shield className="h-4 w-4 text-sky-600" />
          <span>Role-Based Workspace Explorer</span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Your account role controls which workspace you can access after signing in. Privileged roles are assigned to accounts, not selected here.
        </p>

        <div className="space-y-2.5">
          {(
            [
              { role: 'PASSENGER', title: 'Passenger', desc: 'Bookings, interactive seat map, PDF boarding passes & loyalty points' },
              { role: 'AGENT', title: 'Travel Agent', desc: 'Customer bookings, agency commission tracking & revenue reports' },
              { role: 'OPERATOR', title: 'Airline Operator', desc: 'Flight creation, gate/crew assignment, status updates & manifests' },
              { role: 'SUPPORT', title: 'Customer Support', desc: 'Support tickets, booking verification & refund assistance' },
              { role: 'ADMIN', title: 'Super Admin', desc: 'Global revenue analytics, RBAC management, refund approvals & audit logs' },
            ] as Array<{ role: UserRole; title: string; desc: string }>
          ).map((item) => (
            <div
              key={item.role}
              className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</div>
              </div>
              <Shield className="h-4 w-4 text-sky-600 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [role, setRole] = useState<'PASSENGER' | 'AGENT'>('PASSENGER');
  const [agencyName, setAgencyName] = useState('');
  const [loading, setLoading] = useState(false);
  const inputClassName = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500';
  const roles = [
    {
      id: 'PASSENGER' as const,
      title: 'Passenger',
      description: 'Plan trips and manage your own travel.',
      icon: UserRound,
      benefits: ['Book and manage flights', 'Choose seats and access tickets'],
    },
    {
      id: 'AGENT' as const,
      title: 'Travel agent',
      description: 'Organize trips for your agency clients.',
      icon: BriefcaseBusiness,
      benefits: ['Manage customer bookings', 'Track agency commissions'],
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role, agencyName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Registration failed');
      dispatch(setCredentials({ user: json.user, token: json.token }));
      toast.success('Account created! Welcome to AeroNexa.');
      navigate(role === 'AGENT' ? '/dashboard/agent' : '/dashboard/passenger');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
      <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[0.85fr_1.15fr]">
        <aside className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-sky-950 to-blue-900 p-6 text-white sm:p-9 lg:p-10">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border-[34px] border-white/5" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full border-[34px] border-sky-300/10" />
          <div className="relative flex h-full flex-col">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-sky-100">
              <Sparkles className="h-3.5 w-3.5" /> Your journey starts here
            </div>
            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Create your AeroNexa account
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-sky-100/80">
              Choose the account that fits your travel needs. You can start managing your journeys as soon as you sign up.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {roles.map((option) => {
                const Icon = option.icon;
                const selected = role === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRole(option.id)}
                    className={`rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      selected
                        ? 'border-sky-300/70 bg-white/15 shadow-lg shadow-slate-950/10'
                        : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${selected ? 'bg-sky-300 text-slate-950' : 'bg-white/10 text-sky-100'}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{option.title}</span>
                          {selected && <BadgeCheck aria-label="Selected" className="h-4 w-4 shrink-0 text-sky-200" />}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-sky-100/75">{option.description}</span>
                      </span>
                    </span>
                    <span className="mt-4 grid gap-2 border-t border-white/10 pt-3">
                      {option.benefits.map((benefit) => (
                        <span key={benefit} className="flex items-center gap-2 text-xs text-sky-50/90">
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" /> {benefit}
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-auto hidden items-center gap-3 border-t border-white/10 pt-6 text-xs text-sky-100/70 lg:flex">
              <Shield className="h-4 w-4 shrink-0 text-emerald-300" />
              Your account information is protected and securely managed.
            </div>
          </div>
        </aside>

        <section className="p-5 sm:p-8 lg:p-10">
          <div className="mb-7">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
              {role === 'AGENT' ? <Building2 className="h-5 w-5" /> : <Plane className="h-5 w-5" />}
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700 dark:text-sky-300">
              {role === 'AGENT' ? 'Agency partner registration' : 'Passenger registration'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              {role === 'AGENT' ? 'Set up your agency account' : 'Set up your traveler account'}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {role === 'AGENT'
                ? 'Add your agency details and create secure sign-in credentials.'
                : 'Enter your details to book and manage your flights in one place.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className={`grid grid-cols-1 gap-4 ${role === 'AGENT' ? 'sm:grid-cols-2' : ''}`}>
              <label htmlFor="register-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full name
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`${inputClassName} mt-2`}
                />
              </label>
              <label htmlFor="register-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email address
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${inputClassName} mt-2`}
                />
              </label>
              {role === 'AGENT' && (
                <label htmlFor="register-agency" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 sm:col-span-2">
                  Travel agency name
                  <input
                    id="register-agency"
                    type="text"
                    autoComplete="organization"
                    required
                    minLength={2}
                    maxLength={150}
                    placeholder="Your registered agency name"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    className={`${inputClassName} mt-2`}
                  />
                </label>
              )}
            </div>

            <label htmlFor="register-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Password
              <span className="relative mt-2 block">
                <input
                  id="register-password"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClassName} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  aria-pressed={passwordVisible}
                  className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
                >
                  {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
              <span className="mt-2 block font-normal text-slate-500 dark:text-slate-400">Use at least 8 characters.</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              {loading ? 'Creating your account…' : `Create ${role === 'AGENT' ? 'agent' : 'passenger'} account`}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-sky-700 hover:underline dark:text-sky-300">
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Reset Password
        </h1>
        {sent ? (
          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-4 text-sm text-emerald-700 dark:text-emerald-300">
            If an account matches {email}, a verification link has been dispatched.
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
              toast.success('Password reset instructions dispatched');
            }}
            className="space-y-4"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
            >
              Send Reset Instructions
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
