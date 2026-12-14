import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { ShieldAlert } from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { store } from './store/index.ts';
import { useAppDispatch, useAppSelector } from './store/hooks.ts';
import { setAuthHydrated, setCredentials, type ClientUser } from './store/slices/authSlice.ts';
import { api } from './store/services/api.ts';
import { ErrorBoundary } from './components/shared/ErrorBoundary.tsx';
import { LoadingIndicator } from './components/shared/LoadingIndicator.tsx';
import { ThemeSync } from './components/shared/ThemeSync.tsx';
import { SoundSync } from './components/shared/SoundSync.tsx';
import { PublicNavbar } from './components/navigation/PublicNavbar.tsx';
import { PublicFooter } from './components/navigation/PublicFooter.tsx';
import type { UserRole } from './lib/auth-server.ts';

const HomePage = lazy(() => import('./routes/HomePage.tsx').then((module) => ({ default: module.HomePage })));
const FlightsPage = lazy(() => import('./routes/FlightsPage.tsx').then((module) => ({ default: module.FlightsPage })));
const BookingPage = lazy(() => import('./routes/BookingPage.tsx').then((module) => ({ default: module.BookingPage })));
const LoginPage = lazy(() => import('./routes/AuthPages.tsx').then((module) => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('./routes/AuthPages.tsx').then((module) => ({ default: module.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./routes/AuthPages.tsx').then((module) => ({ default: module.ForgotPasswordPage })));
const DestinationsPage = lazy(() => import('./routes/DestinationsPage.tsx').then((module) => ({ default: module.DestinationsPage })));
const AirlinesPage = lazy(() => import('./routes/AirlinesPage.tsx').then((module) => ({ default: module.AirlinesPage })));
const OffersPage = lazy(() => import('./routes/OffersPage.tsx').then((module) => ({ default: module.OffersPage })));
const HelpPage = lazy(() => import('./routes/HelpPage.tsx').then((module) => ({ default: module.HelpPage })));
const AboutPage = lazy(() => import('./routes/PublicInfoPages.tsx').then((module) => ({ default: module.AboutPage })));
const ContactPage = lazy(() => import('./routes/PublicInfoPages.tsx').then((module) => ({ default: module.ContactPage })));
const LegalPage = lazy(() => import('./routes/PublicInfoPages.tsx').then((module) => ({ default: module.LegalPage })));
const PassengerDashboard = lazy(() => import('./routes/dashboards/PassengerDashboard.tsx').then((module) => ({ default: module.PassengerDashboard })));
const AgentDashboard = lazy(() => import('./routes/dashboards/AgentDashboard.tsx').then((module) => ({ default: module.AgentDashboard })));
const OperatorDashboard = lazy(() => import('./routes/dashboards/OperatorDashboard.tsx').then((module) => ({ default: module.OperatorDashboard })));
const SupportDashboard = lazy(() => import('./routes/dashboards/SupportDashboard.tsx').then((module) => ({ default: module.SupportDashboard })));
const AdminDashboard = lazy(() => import('./routes/dashboards/AdminDashboard.tsx').then((module) => ({ default: module.AdminDashboard })));

function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<LoadingIndicator className="min-h-[40vh]" />}>
          <Outlet />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}

function RoleGuard({ allowed, children }: { allowed: UserRole[]; children: ReactNode }) {
  const { user, token, hydrated } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (!hydrated) {
    return (
      <LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />
    );
  }

  if (!user || !token) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (!allowed.includes(user.role)) {
    const ownDashboard = `/dashboard/${user.role.toLowerCase()}`;
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-6">
        <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Workspace Access Restricted
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Your account is authorized for the <span className="font-semibold">{user.role}</span> workspace and cannot open this route.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to={ownDashboard}
              className="rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
            >
              Go to My Dashboard
            </Link>
            <Link
              to="/"
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Public Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function CheckoutReturnNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { hydrated, user, token } = useAppSelector((s) => s.auth);
  const processedSessionId = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const checkoutStatus = params.get('checkout');
    if (checkoutStatus !== 'success' && checkoutStatus !== 'cancelled') return;

    if (checkoutStatus === 'success' && !hydrated) return;

    const sessionId = params.get('session_id');
    if (checkoutStatus === 'cancelled') {
      toast.info('Checkout was cancelled. No payment was completed.');
      params.delete('checkout');
      params.delete('session_id');
      const query = params.toString();
      navigate(
        { pathname: location.pathname, search: query ? `?${query}` : '' },
        { replace: true }
      );
    } else if (!sessionId) {
      toast.error('Missing Stripe checkout session reference.');
      params.delete('checkout');
      const query = params.toString();
      navigate(
        { pathname: location.pathname, search: query ? `?${query}` : '' },
        { replace: true }
      );
    } else {
      if (processedSessionId.current === sessionId) return;
      processedSessionId.current = sessionId;

      const dashboardPath = user
        ? `/dashboard/${user.role.toLowerCase()}/bookings`
        : '/dashboard/passenger/bookings';

      void (async () => {
        try {
          const response = await fetch(`/api/payments/confirm?session_id=${encodeURIComponent(sessionId)}`, {
            cache: 'no-store',
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Unable to verify payment');

          if (result.status === 'PAID') {
            toast.success(`Payment complete. Booking PNR: ${result.pnr}. Your ticket is in My Bookings.`);
          } else {
            toast.info('Payment is processing. Your booking will update when Stripe confirms it.');
          }
          dispatch(api.util.invalidateTags(['Bookings', 'Notifications', 'Loyalty']));
        } catch (error: unknown) {
          console.error('Stripe checkout return verification failed:', error);
          toast.error('Payment status could not be verified. Your dashboard will show the latest booking status.');
          dispatch(api.util.invalidateTags(['Bookings', 'Notifications', 'Loyalty']));
        } finally {
          navigate(dashboardPath, { replace: true });
        }
      })();
    }
  }, [dispatch, hydrated, location.pathname, location.search, navigate, token, user]);

  return null;
}

function RestoreAuthSession() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let active = true;
    void fetch('/api/auth/session')
      .then(async (response) => {
        const responseBody = await response.text();
        let result: { error?: string; user?: ClientUser | null; token?: string | null } | null = null;
        if (responseBody.trim()) {
          try {
            const parsed: unknown = JSON.parse(responseBody);
            if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
              result = parsed as { error?: string; user?: ClientUser | null; token?: string | null };
            }
          } catch {
            if (response.ok) {
              throw new Error('Authentication service returned an invalid response');
            }
          }
        }
        if (!response.ok) {
          throw new Error(result?.error || `Unable to restore session (HTTP ${response.status})`);
        }
        if (
          !result ||
          !('user' in result) ||
          !('token' in result) ||
          (result.user !== null && typeof result.user !== 'object') ||
          (result.token !== null && typeof result.token !== 'string')
        ) {
          throw new Error('Authentication service returned invalid session data');
        }
        return result;
      })
      .then((result) => {
        if (!active) return;
        if (store.getState().auth.hydrated) return;
        if (result.user && result.token) {
          dispatch(setCredentials({ user: result.user, token: result.token }));
        } else {
          dispatch(setAuthHydrated());
        }
      })
      .catch((error: unknown) => {
        console.error('Authentication session restoration failed:', error);
        if (active && !store.getState().auth.hydrated) dispatch(setAuthHydrated());
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Provider store={store}>
        <ThemeSync />
        <Toaster position="top-right" richColors duration={1000} />
        <BrowserRouter>
          <RestoreAuthSession />
          <CheckoutReturnNotice />
          <SoundSync />
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/flights" element={<FlightsPage />} />
              <Route path="/booking" element={<BookingPage />} />
              <Route path="/destinations" element={<DestinationsPage />} />
              <Route path="/airlines" element={<AirlinesPage />} />
              <Route path="/offers" element={<OffersPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/privacy" element={<LegalPage type="privacy" />} />
              <Route path="/terms" element={<LegalPage type="terms" />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            <Route
              path="/dashboard/passenger/*"
              element={
                <RoleGuard allowed={['PASSENGER', 'ADMIN']}>
                  <Suspense fallback={<LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />}>
                    <PassengerDashboard />
                  </Suspense>
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard/agent/*"
              element={
                <RoleGuard allowed={['AGENT', 'ADMIN']}>
                  <Suspense fallback={<LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />}>
                    <AgentDashboard />
                  </Suspense>
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard/operator/*"
              element={
                <RoleGuard allowed={['OPERATOR', 'ADMIN']}>
                  <Suspense fallback={<LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />}>
                    <OperatorDashboard />
                  </Suspense>
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard/support/*"
              element={
                <RoleGuard allowed={['SUPPORT', 'ADMIN']}>
                  <Suspense fallback={<LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />}>
                    <SupportDashboard />
                  </Suspense>
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard/admin/*"
              element={
                <RoleGuard allowed={['ADMIN']}>
                  <Suspense fallback={<LoadingIndicator className="min-h-screen bg-slate-50 dark:bg-slate-950" size="large" />}>
                    <AdminDashboard />
                  </Suspense>
                </RoleGuard>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </Provider>
    </ErrorBoundary>
  );
}
