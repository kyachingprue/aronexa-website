import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signInWithPopup } from 'firebase/auth';
import { Eye, EyeOff, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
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

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const res = await fetch('/api/auth/firebase-exchange', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Google verification failed');
      completeSignIn(json.user, json.token);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Google Sign-In was cancelled or failed'));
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

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          Continue with Google
        </button>

        <div className="relative text-center text-xs text-slate-400">
          <span className="bg-white dark:bg-slate-900 px-3 relative z-10">or sign in with email</span>
          <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200 dark:bg-slate-800" />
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
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Create AeroNexa Account
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Enroll as an individual traveler or certified travel agency partner.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setRole('PASSENGER')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                role === 'PASSENGER' ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Passenger
            </button>
            <button
              type="button"
              onClick={() => setRole('AGENT')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                role === 'AGENT' ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Travel Agent
            </button>
          </div>

          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          {role === 'AGENT' && (
            <input
              type="text"
              required
              placeholder="Travel Agency Name"
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
          )}
          <div className="relative">
            <input
              type={passwordVisible ? 'text' : 'password'}
              required
              minLength={8}
              placeholder="Password (min. 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 pr-10 text-sm"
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
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 dark:bg-sky-500 py-2.5 text-sm font-semibold text-white dark:text-slate-950"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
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
