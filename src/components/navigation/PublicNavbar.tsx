import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import Image from 'next/image';
import { Menu, Monitor, Moon, Plane, Sun, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { toggleSoundEnabled, type ThemeMode } from '../../store/slices/uiSlice.ts';
import { applyAnimatedThemeChange } from '../../lib/theme-transition.ts';
import { soundSystem } from '../../lib/sound-system.ts';
import { t } from '../../lib/i18n.ts';

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [portalRoot] = useState<HTMLElement | null>(() =>
    typeof document === 'undefined' ? null : document.body
  );
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const themeButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((s) => s.auth);
  const lang = useAppSelector((s) => s.ui.language);
  const theme = useAppSelector((s) => s.ui.theme);
  const soundEnabled = useAppSelector((s) => s.ui.soundEnabled);
  const location = useLocation();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
        setThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const menuButton = mobileMenuButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const previousBodyWidth = document.body.style.width;
    const previousRootOverflowX = document.documentElement.style.overflowX;
    const previousRootOverflowY = document.documentElement.style.overflowY;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflowX = 'clip';
    document.documentElement.style.overflowY = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPaddingRight = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.width = `calc(100% + ${scrollbarWidth}px)`;
      document.body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }
    mobileCloseButtonRef.current?.focus({ preventScroll: true });

    const handleDrawerKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;
      const focusableElements = mobileDrawerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])'
      );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleDrawerKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      document.body.style.width = previousBodyWidth;
      document.documentElement.style.overflowX = previousRootOverflowX;
      document.documentElement.style.overflowY = previousRootOverflowY;
      document.removeEventListener('keydown', handleDrawerKeyDown);
      menuButton?.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  const dashboardHref = user ? `/dashboard/${user.role.toLowerCase()}` : '/login';

  const navLinks = [
    { to: '/', label: t(lang, 'homeNav') },
    { to: '/flights', label: t(lang, 'flightsNav') },
    { to: '/destinations', label: t(lang, 'destinationsNav') },
    { to: '/airlines', label: t(lang, 'airlinesNav') },
    { to: '/offers', label: t(lang, 'offersNav') },
    { to: '/help', label: t(lang, 'helpNav') },
  ];

  const isRouteActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  const themeOptions: Array<{ id: ThemeMode; label: string; icon: LucideIcon }> = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-6 sm:px-6">
        <Link
          to="/"
          aria-label="AeroNexa home"
          className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <Image
            src="/airplane-mode.png"
            alt=""
            width={40}
            height={40}
            priority
            className="h-9 w-9 rounded-full object-contain"
          />
          <span>AeroNexa</span>
        </Link>

        <LayoutGroup id="public-navbar-routes">
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1 rounded-xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-100/70 dark:bg-slate-900/70 p-1 text-sm font-medium"
          >
            {navLinks.map((item) => {
              const active = isRouteActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-sky-700 dark:text-sky-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="public-nav-active-surface"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-slate-800/95 shadow-sm ring-1 ring-slate-200/80 dark:ring-sky-500/30"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {active && (
                      <motion.span
                        layoutId="public-nav-active-plane"
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        className="inline-flex items-center justify-center text-sky-600 dark:text-sky-400"
                      >
                        <Plane className="h-3.5 w-3.5 rotate-45" />
                      </motion.span>
                    )}
                    <span>{item.label}</span>
                  </span>
                  {active && (
                    <motion.span
                      layoutId="public-nav-active-bar"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute bottom-0.5 left-3 right-3 h-0.5 rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-sky-500"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </LayoutGroup>

        <div className="flex items-center gap-2 shrink-0">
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
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Sound On' : 'Sound Muted'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
              soundEnabled
                ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <div className="relative" ref={themeMenuRef}>
            <button
              ref={themeButtonRef}
              type="button"
              data-sound="toggle"
              onClick={() => setThemeOpen((v) => !v)}
              aria-label="Switch theme"
              aria-expanded={themeOpen}
              title={`Theme: ${theme}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors overflow-hidden"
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
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-sound="toggle"
                        onClick={() => {
                          setThemeOpen(false);
                          applyAnimatedThemeChange(dispatch, opt.id, themeButtonRef.current);
                        }}
                        className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Link
            to={dashboardHref}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-slate-900 dark:bg-sky-500 px-4 py-2 text-sm font-medium text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
          >
            {user ? t(lang, 'openDashboard') : t(lang, 'signIn')}
          </Link>

          <button
            ref={mobileMenuButtonRef}
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={mobileOpen ? 'close' : 'open'}
                initial={{ rotate: -45, scale: 0.7, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 45, scale: 0.7, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="inline-flex"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
      </header>
      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {mobileOpen && (
              <>
                <motion.button
                  key="mobile-navigation-backdrop"
                  type="button"
                  aria-label="Close navigation menu"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setMobileOpen(false)}
                  className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm lg:hidden"
                />
                <motion.aside
                  key="mobile-navigation-drawer"
                  id="mobile-navigation"
                  ref={mobileDrawerRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Mobile navigation"
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                  className="fixed inset-y-0 right-0 z-[51] flex h-dvh max-h-dvh w-[min(88vw,24rem)] flex-col overflow-hidden border-l border-slate-200 bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl dark:border-slate-800 dark:bg-slate-950 lg:hidden"
                >
                  <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                    <span className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                      <Image
                        src="/airplane-mode.png"
                        alt=""
                        width={36}
                        height={36}
                        className="h-8 w-8 rounded-full object-contain"
                      />
                      AeroNexa
                    </span>
                    <button
                      ref={mobileCloseButtonRef}
                      type="button"
                      data-sound="toggle"
                      aria-label="Close navigation menu"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <nav aria-label="Mobile navigation links" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-4">
                    {navLinks.map((item) => {
                      const active = isRouteActive(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center justify-between rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                            active
                              ? 'border-l-2 border-sky-500 bg-sky-50 font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900'
                          }`}
                        >
                          <span>{item.label}</span>
                          {active && <Plane className="h-3.5 w-3.5 rotate-45 text-sky-600 dark:text-sky-400" />}
                        </Link>
                      );
                    })}
                    <Link
                      to={dashboardHref}
                      onClick={() => setMobileOpen(false)}
                      className="mt-3 block w-full rounded-lg bg-slate-900 px-4 py-3 text-center text-sm font-medium text-white dark:bg-sky-500 dark:text-slate-950"
                    >
                      {user ? t(lang, 'openDashboard') : t(lang, 'signIn')}
                    </Link>
                  </nav>
                </motion.aside>
              </>
            )}
          </AnimatePresence>,
          portalRoot
        )}
    </>
  );
}
