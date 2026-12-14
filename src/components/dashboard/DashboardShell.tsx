import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Image from 'next/image';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowUp,
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Search,
  Sun,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { clearCredentials } from '../../store/slices/authSlice.ts';
import {
  setCurrency,
  toggleDashboardLayout,
  toggleSidebar,
  toggleSoundEnabled,
  type CurrencyCode,
  type ThemeMode,
} from '../../store/slices/uiSlice.ts';
import { applyAnimatedThemeChange } from '../../lib/theme-transition.ts';
import { soundSystem } from '../../lib/sound-system.ts';
import { AutoHideScroll } from '../shared/AutoHideScroll.tsx';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../../store/services/api.ts';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  description?: string;
}

export function useDashboardRoute(basePath: string, navItems: NavItem[], defaultTab = 'overview') {
  const { '*': splat } = useParams();
  const navigate = useNavigate();
  const segment = (splat || '').split('/').filter(Boolean)[0];
  const activeTab = navItems.some((item) => item.id === segment) ? segment! : defaultTab;

  const setActiveTab = useCallback(
    (tabId: string) => {
      const target = tabId === defaultTab ? basePath : `${basePath}/${tabId}`;
      navigate(target);
    },
    [basePath, defaultTab, navigate]
  );

  return [activeTab, setActiveTab] as const;
}

interface DashboardShellProps {
  roleLabel: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isLoadingData?: boolean;
  children: ReactNode;
}

export function DashboardShell({
  roleLabel,
  navItems,
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  isLoadingData = false,
  children,
}: DashboardShellProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);
  const { theme, currency, sidebarCollapsed, dashboardLayout, soundEnabled } = useAppSelector((s) => s.ui);

  // Expanded toggles between 72px icon-only rail and 224px labeled sidebar
  const expanded = sidebarCollapsed;
  const isFluid = dashboardLayout === 'fluid';

  const [mobileOpen, setMobileOpen] = useState(false);
  const [portalRoot] = useState<HTMLElement | null>(() =>
    typeof document === 'undefined' ? null : document.body
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const notificationReadAttemptedRef = useRef(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<{ label: string; top: number } | null>(null);
  const [navOverflow, setNavOverflow] = useState(false);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const [navScrolling, setNavScrolling] = useState(false);
  const [mainScrolling, setMainScrolling] = useState(false);

  const mainScrollRef = useRef<HTMLElement>(null);
  const navScrollRef = useRef<HTMLElement>(null);
  const navScrollIdleRef = useRef<number | null>(null);
  const mainScrollIdleRef = useRef<number | null>(null);
  const activeNavBtnRef = useRef<HTMLButtonElement>(null);
  const headerMenusRef = useRef<HTMLDivElement>(null);
  const themeButtonRef = useRef<HTMLButtonElement>(null);

  const { data: notifData } = useGetNotificationsQuery(undefined, { skip: !user });
  const [markRead] = useMarkNotificationReadMutation();
  const notifications = notifData?.notifications ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const handleNotificationRead = async (id: number) => {
    try {
      await markRead(id).unwrap();
    } catch {
      toast.error('Could not update notification');
    }
  };
  const [markAllNotificationsRead] = useMarkAllNotificationsReadMutation();

  useEffect(() => {
    if (!notifOpen) {
      notificationReadAttemptedRef.current = false;
      return;
    }
    if (unreadCount === 0 || notificationReadAttemptedRef.current) return;

    notificationReadAttemptedRef.current = true;
    void markAllNotificationsRead()
      .unwrap()
      .catch(() => toast.error('Could not mark notifications as read'));
  }, [markAllNotificationsRead, notifOpen, unreadCount]);

  const activeIndex = Math.max(
    0,
    navItems.findIndex((item) => item.id === activeTab)
  );
  const activeNavItem = navItems[activeIndex] ?? navItems[0];
  const overviewItem = navItems[0];

  // Track flight direction along the vertical rail so the airplane banks up/down while traveling
  const prevIndexRef = useRef(activeIndex);
  const [flightPitchDeg, setFlightPitchDeg] = useState(45);

  useEffect(() => {
    const prev = prevIndexRef.current;
    if (prev !== activeIndex) {
      setFlightPitchDeg(activeIndex > prev ? 135 : -45);
      prevIndexRef.current = activeIndex;
      const settleTimer = window.setTimeout(() => setFlightPitchDeg(45), 260);
      return () => window.clearTimeout(settleTimer);
    }
  }, [activeIndex]);

  const updateNavOverflowState = useCallback(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const hasOverflow = el.scrollHeight > el.clientHeight + 2;
    setNavOverflow(hasOverflow);
    setCanScrollUp(hasOverflow && el.scrollTop > 4);
    setCanScrollDown(hasOverflow && el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  }, []);

  useEffect(() => {
    updateNavOverflowState();
    const el = navScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => updateNavOverflowState());
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateNavOverflowState, navItems.length, expanded]);

  useEffect(() => {
    return () => {
      if (navScrollIdleRef.current !== null) {
        window.clearTimeout(navScrollIdleRef.current);
      }
      if (mainScrollIdleRef.current !== null) {
        window.clearTimeout(mainScrollIdleRef.current);
      }
    };
  }, []);

  // Reset independent vertical scroll container cleanly when switching routes
  // and keep the active sidebar route smoothly scrolled into view on vertical overflow
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (activeNavBtnRef.current) {
      activeNavBtnRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const checkTimer = window.setTimeout(updateNavOverflowState, 220);
    return () => window.clearTimeout(checkTimer);
  }, [activeTab, updateNavOverflowState]);

  // Close header dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerMenusRef.current && !headerMenusRef.current.contains(event.target as Node)) {
        setThemeOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavScroll = () => {
    setHoveredNav(null);
    updateNavOverflowState();
    setNavScrolling(true);
    if (navScrollIdleRef.current !== null) {
      window.clearTimeout(navScrollIdleRef.current);
    }
    navScrollIdleRef.current = window.setTimeout(() => {
      setNavScrolling(false);
    }, 900);
  };

  const handleMainScroll = () => {
    if (!mainScrollRef.current) return;
    setShowScrollTop(mainScrollRef.current.scrollTop > 280);
    setMainScrolling(true);
    if (mainScrollIdleRef.current !== null) {
      window.clearTimeout(mainScrollIdleRef.current);
    }
    mainScrollIdleRef.current = window.setTimeout(() => {
      setMainScrolling(false);
    }, 850);
  };

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Sign-out request failed');
      dispatch(clearCredentials());
      navigate('/login');
    } catch (error) {
      console.error('Sign-out failed:', error);
      toast.error('Unable to sign out. Please try again.');
    }
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <div className="h-dvh w-full overflow-hidden flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Fixed Left Vertical Icon-Only Sidebar (~72px default, expandable to 224px) */}
      <aside
        aria-label="Dashboard navigation"
        className={`hidden md:flex flex-col shrink-0 h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-[width] duration-200 relative z-30 ${
          expanded ? 'w-[224px]' : 'w-[72px]'
        }`}
      >
        {/* Fixed Brand Header */}
        <div className="h-16 shrink-0 flex items-center justify-center border-b border-slate-200 dark:border-slate-800 px-3">
          <Link
            to="/"
            title="AeroNexa Public Home"
            className="flex items-center gap-2.5 font-display font-bold text-slate-900 dark:text-white whitespace-nowrap overflow-hidden"
          >
            <Image
              src="/airplane-mode.png"
              alt=""
              width={40}
              height={40}
              priority
              className="h-9 w-9 shrink-0 rounded-full object-contain"
            />
            {expanded && <span className="text-base tracking-tight">AeroNexa</span>}
          </Link>
        </div>

        {/* Fixed & Conditional Smooth-Scrolling Navigation Track */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          {canScrollUp && (
            <button
              type="button"
              data-sound="toggle"
              aria-label="Scroll routes up"
              onClick={() => navScrollRef.current?.scrollBy({ top: -120, behavior: 'smooth' })}
              className="absolute top-0 inset-x-0 z-20 flex h-6 items-center justify-center bg-gradient-to-b from-white via-white/90 to-transparent dark:from-slate-900 dark:via-slate-900/90 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          )}

          <nav
            ref={navScrollRef}
            onScroll={handleNavScroll}
            data-overflow={navOverflow ? 'true' : 'false'}
            data-scrolling={navScrolling ? 'true' : 'false'}
            data-swipe-sound="true"
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-smooth sidebar-scroll"
          >
            <div className="relative min-h-full py-4 px-2.5 space-y-1">
              {/* Vertical Sidebar Navigation Flight Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[11px] top-6 bottom-6 w-[2px] rounded-full bg-gradient-to-b from-sky-500/20 via-cyan-500/35 to-violet-500/20 dark:from-sky-400/25 dark:via-cyan-400/40 dark:to-violet-400/25"
              />

              {/* Animated Airplane gliding along the vertical sidebar line between active routes */}
              <motion.div
                aria-hidden="true"
                initial={false}
                animate={{
                  y: activeIndex * 48,
                  rotate: flightPitchDeg,
                }}
                transition={{
                  y: { type: 'spring', stiffness: 320, damping: 28 },
                  rotate: { duration: 0.18 },
                }}
                className="pointer-events-none absolute left-[2px] top-[29px] z-20 flex h-5 w-5 items-center justify-center rounded-full bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm ring-1 ring-sky-500/50"
              >
                <Plane className="h-3 w-3" />
              </motion.div>

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeTab;
                return (
                  <div key={item.id} className="relative">
                    <button
                      ref={isActive ? activeNavBtnRef : undefined}
                      type="button"
                      data-sound="dashboardRoute"
                      onClick={() => onSelectTab(item.id)}
                      onMouseEnter={(e) => {
                        if (expanded) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        setHoveredNav({ label: item.label, top: rect.top + rect.height / 2 });
                      }}
                      onFocus={(e) => {
                        if (expanded) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        setHoveredNav({ label: item.label, top: rect.top + rect.height / 2 });
                      }}
                      onMouseLeave={() => setHoveredNav(null)}
                      onBlur={() => setHoveredNav(null)}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative w-full h-11 flex items-center ${
                        expanded ? 'justify-start px-3.5 gap-3' : 'justify-center'
                      } rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeNavIndicator"
                          transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-600 via-cyan-600 to-violet-600 shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 h-5 w-5 shrink-0" />
                      {expanded && (
                        <span className="relative z-10 text-xs font-semibold truncate">
                          {item.label}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </nav>

          {canScrollDown && (
            <button
              type="button"
              data-sound="toggle"
              aria-label="Scroll routes down"
              onClick={() => navScrollRef.current?.scrollBy({ top: 120, behavior: 'smooth' })}
              className="absolute bottom-0 inset-x-0 z-20 flex h-6 items-center justify-center bg-gradient-to-t from-white via-white/90 to-transparent dark:from-slate-900 dark:via-slate-900/90 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Unclipped Floating Tooltip for Icon-Only Mode */}
        {!expanded && hoveredNav && (
          <div
            role="tooltip"
            style={{ top: hoveredNav.top }}
            className="pointer-events-none fixed left-[80px] -translate-y-1/2 z-50 rounded-md bg-slate-900 dark:bg-slate-800 border border-slate-800 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg whitespace-nowrap"
          >
            {hoveredNav.label}
          </div>
        )}

        {/* Fixed Collapse/Expand Toggle */}
        <div className="shrink-0 p-2.5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            data-sound="toggle"
            onClick={() => dispatch(toggleSidebar())}
            title={expanded ? 'Collapse to Icon-Only Sidebar' : 'Expand Sidebar Labels'}
            aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {expanded ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            {expanded && <span className="text-xs font-medium">Icon-Only</span>}
          </button>
        </div>
      </aside>

      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {mobileOpen && (
              <div className="fixed inset-0 z-50 flex h-dvh overflow-hidden md:hidden">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-slate-950/60"
                  onClick={() => setMobileOpen(false)}
                />
                <motion.div
                  initial={{ x: -260 }}
                  animate={{ x: 0 }}
                  exit={{ x: -260 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Dashboard navigation"
                  className="relative z-10 flex h-full max-h-dvh min-h-0 w-[min(88vw,16rem)] shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex shrink-0 items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800">
                    <Link
                      to="/"
                      title="AeroNexa Public Home"
                      onClick={() => setMobileOpen(false)}
                      className="font-display font-bold text-slate-900 dark:text-white"
                    >
                      AeroNexa
                    </Link>
                    <button
                      type="button"
                      data-sound="toggle"
                      aria-label="Close navigation drawer"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain scroll-smooth sidebar-scroll p-4">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const active = item.id === activeTab;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-sound="dashboardRoute"
                          onClick={() => {
                            onSelectTab(item.id);
                            setMobileOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                            active
                              ? 'bg-gradient-to-r from-sky-600 to-violet-600 text-white'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          portalRoot
        )}

      {/* Main Column: Fixed Header + Independently Scrollable Vertical Workspace */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Fixed Top Dashboard Header */}
        <header className="h-16 shrink-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              data-sound="toggle"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation drawer"
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <button
                type="button"
                data-sound="dashboardRoute"
                onClick={() => overviewItem && onSelectTab(overviewItem.id)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hidden sm:inline transition-colors"
              >
                {roleLabel}
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400 hidden sm:inline shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {activeNavItem?.label}
              </span>
            </div>
          </div>

          <div ref={headerMenusRef} className="flex items-center gap-2 shrink-0">
            {/* Search Filter */}
            <div className="relative hidden lg:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Filter records..."
                className="w-48 xl:w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Flexible Layout Width Toggle (Contained vs Fluid Full-Width) */}
            <button
              type="button"
              data-sound="toggle"
              onClick={() => dispatch(toggleDashboardLayout())}
              title={isFluid ? 'Switch to Centered Layout' : 'Switch to Full-Width Fluid Layout'}
              aria-label={isFluid ? 'Switch to centered layout' : 'Switch to fluid layout'}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              {isFluid ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {/* Sound Toggle */}
            <button
              type="button"
              data-sound="none"
              onClick={() => {
                const next = !soundEnabled;
                dispatch(toggleSoundEnabled());
                if (next) {
                  soundSystem.setEnabled(true);
                  soundSystem.play('toggle', true);
                }
              }}
              title={soundEnabled ? 'Mute Sound Effects' : 'Enable Sound Effects'}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              aria-pressed={soundEnabled}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors ${
                soundEnabled ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {/* Currency */}
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => dispatch(setCurrency(e.target.value as CurrencyCode))}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="SGD">SGD</option>
              <option value="JPY">JPY</option>
              <option value="CHF">CHF</option>
            </select>

            {/* Theme Switcher (Light / Dark / System) */}
            <div className="relative">
              <button
                ref={themeButtonRef}
                type="button"
                data-sound="toggle"
                onClick={() => {
                  setThemeOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                aria-label="Theme preference"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 overflow-hidden transition-colors"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={theme}
                    initial={{ rotate: -45, scale: 0.55, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 45, scale: 0.55, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className={`inline-flex items-center justify-center ${
                      theme === 'dark'
                        ? 'text-sky-400'
                        : theme === 'light'
                          ? 'text-amber-500'
                          : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <ThemeIcon className="h-4 w-4" />
                  </motion.span>
                </AnimatePresence>
              </button>
              <AnimatePresence>
                {themeOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.95 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-2 w-36 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-1.5 z-50 space-y-0.5 origin-top-right"
                  >
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as Array<{ id: ThemeMode; label: string; icon: LucideIcon }>
                    ).map((opt) => {
                      const OptIcon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-sound="toggle"
                          onClick={() => {
                            setThemeOpen(false);
                            applyAnimatedThemeChange(dispatch, opt.id, themeButtonRef.current);
                          }}
                          className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                            theme === opt.id
                              ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <OptIcon className="h-3.5 w-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                data-sound="toggle"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                  setThemeOpen(false);
                }}
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-sky-600 px-1 text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed inset-x-3 top-[4.5rem] z-50 max-h-[calc(100dvh-5.5rem)] space-y-2 overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[min(20rem,calc(100vw-1.5rem))]">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white px-1">
                    Notifications ({unreadCount} unread)
                  </div>
                  <AutoHideScroll className="max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain space-y-1.5 sm:max-h-64">
                    {notifications.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500 text-center">No notifications yet</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void handleNotificationRead(n.id)}
                          className={`w-full text-left rounded-lg p-2.5 text-xs transition-colors ${
                            n.isRead
                              ? 'bg-slate-50 dark:bg-slate-950/60 text-slate-500'
                              : 'bg-sky-50 dark:bg-sky-950/50 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          <div className="break-words font-semibold">{n.title}</div>
                          <div className="mt-0.5 break-words text-[11px] opacity-80">{n.message}</div>
                        </button>
                      ))
                    )}
                  </AutoHideScroll>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                data-sound="toggle"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                  setThemeOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium"
              >
                <span className="h-6 w-6 overflow-hidden rounded-md bg-sky-600 text-white font-bold flex items-center justify-center">
                  {user?.avatarUrl ? (
                    <Image
                      src={user.avatarUrl}
                      alt={`${user.name}'s profile`}
                      width={24}
                      height={24}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    user?.name?.charAt(0).toUpperCase() || 'U'
                  )}
                </span>
                <span className="hidden sm:inline max-w-[120px] truncate">{user?.name}</span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-2 z-50 space-y-1">
                  <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
                    <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mt-0.5">
                      Role: {user?.role}
                    </div>
                  </div>
                  <Link
                    to="/flights"
                    onClick={() => setProfileOpen(false)}
                    className="block rounded-lg px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Search Flights
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Independently Vertically Scrollable Main Workspace */}
        <main
          ref={mainScrollRef}
          onScroll={handleMainScroll}
          data-scrolling={mainScrolling ? 'true' : 'false'}
          data-swipe-sound="true"
          aria-busy={isLoadingData}
          className="relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-smooth subtle-scroll p-4 sm:p-6 lg:p-8"
        >
          <div className={`transition-[max-width] duration-200 ${isFluid ? 'w-full max-w-none' : 'mx-auto max-w-7xl'}`}>
            {overviewItem && activeTab !== overviewItem.id && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
                <button
                  type="button"
                  data-sound="dashboardRoute"
                  onClick={() => onSelectTab(overviewItem.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to {overviewItem.label}</span>
                </button>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {activeNavItem && <activeNavItem.icon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />}
                  <span className="font-medium text-slate-800 dark:text-slate-200">{activeNavItem?.label}</span>
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6 pb-8"
              >
                {isLoadingData && (
                  <div role="status" className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span aria-hidden="true" className="loading-spinner h-3.5 w-3.5 shrink-0" />
                    Loading dashboard data...
                  </div>
                )}
                {children}
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {showScrollTop && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={() => mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="Scroll workspace to top"
                className="fixed bottom-6 right-6 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 shadow-lg hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
              >
                <ArrowUp className="h-4 w-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
