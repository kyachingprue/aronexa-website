import { flushSync } from 'react-dom';
import type { AppDispatch } from '../store/index.ts';
import { setThemeMode, type ThemeMode } from '../store/slices/uiSlice.ts';

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode;
}

export function applyAnimatedThemeChange(
  dispatch: AppDispatch,
  nextMode: ThemeMode,
  originEl?: HTMLElement | null
) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    dispatch(setThemeMode(nextMode));
    return;
  }

  const root = document.documentElement;
  const resolved = resolveTheme(nextMode);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startViewTransition = (
    document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    }
  ).startViewTransition;

  if (!startViewTransition || reducedMotion) {
    root.classList.add('theme-transitioning');
    root.classList.toggle('dark', resolved === 'dark');
    dispatch(setThemeMode(nextMode));
    window.setTimeout(() => root.classList.remove('theme-transitioning'), 1200);
    return;
  }

  const rect = originEl?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 48;
  const y = rect ? rect.top + rect.height / 2 : 32;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  root.style.setProperty('--theme-transition-x', `${x}px`);
  root.style.setProperty('--theme-transition-y', `${y}px`);
  root.style.setProperty('--theme-transition-radius', `${endRadius}px`);

  const transition = startViewTransition.call(document, () => {
    flushSync(() => {
      dispatch(setThemeMode(nextMode));
    });
    root.classList.toggle('dark', resolved === 'dark');
  });

  const clearTransitionOrigin = () => {
    root.style.removeProperty('--theme-transition-x');
    root.style.removeProperty('--theme-transition-y');
    root.style.removeProperty('--theme-transition-radius');
  };
  void transition.finished.then(clearTransitionOrigin, clearTransitionOrigin);
}
