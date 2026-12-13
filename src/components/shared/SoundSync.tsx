import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks.ts';
import { soundSystem, type SoundEffectType } from '../../lib/sound-system.ts';

const VALID_SOUNDS = new Set<string>([
  'button',
  'route',
  'dashboardRoute',
  'toggle',
  'seat',
  'swipe',
  'success',
  'error',
]);

export function SoundSync() {
  const soundEnabled = useAppSelector((s) => s.ui.soundEnabled);
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    soundSystem.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Play distinct route transition sound on pathname changes (skip initial mount)
  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;

    if (location.pathname.startsWith('/dashboard')) {
      soundSystem.play('dashboardRoute');
    } else {
      soundSystem.play('route');
    }
  }, [location.pathname]);

  // Global interactive sound listener for buttons, route links, switches, and seats
  useEffect(() => {
    const handleClickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest('button, a, [role="button"], select');
      if (!interactive) return;

      if (
        interactive.hasAttribute('disabled') ||
        interactive.getAttribute('aria-disabled') === 'true'
      ) {
        return;
      }

      const explicit = interactive.getAttribute('data-sound');
      if (explicit === 'none') return;
      if (explicit && VALID_SOUNDS.has(explicit)) {
        soundSystem.play(explicit as SoundEffectType);
        return;
      }

      if (interactive.tagName === 'SELECT') {
        soundSystem.play('toggle');
        return;
      }

      if (interactive.tagName === 'A') {
        const href = interactive.getAttribute('href') || '';
        if (href.startsWith('/dashboard')) {
          soundSystem.play('dashboardRoute');
        } else {
          soundSystem.play('route');
        }
        return;
      }

      if (
        interactive.hasAttribute('aria-expanded') ||
        interactive.getAttribute('role') === 'switch'
      ) {
        soundSystem.play('toggle');
        return;
      }

      soundSystem.play('button');
    };

    document.addEventListener('click', handleClickCapture, true);
    return () => document.removeEventListener('click', handleClickCapture, true);
  }, []);

  useEffect(() => {
    let pointerStart:
      | { x: number; y: number; startedAt: number }
      | null = null;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !(event.target instanceof Element)) return;
      const target = event.target.closest('[data-swipe-sound="true"]');
      if (!target || event.target.closest('button, a, input, select, textarea, [role="button"]')) {
        pointerStart = null;
        return;
      }
      pointerStart = {
        x: event.clientX,
        y: event.clientY,
        startedAt: performance.now(),
      };
    };

    const handlePointerUp = (event: PointerEvent) => {
      const start = pointerStart;
      pointerStart = null;
      if (!start || event.pointerType !== 'touch') return;

      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      const elapsed = performance.now() - start.startedAt;
      if (distance >= 56 && elapsed <= 900) {
        soundSystem.play('swipe');
      }
    };

    const clearPointerStart = () => {
      pointerStart = null;
    };

    document.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true });
    document.addEventListener('pointerup', handlePointerUp, { capture: true, passive: true });
    document.addEventListener('pointercancel', clearPointerStart, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointerup', handlePointerUp, true);
      document.removeEventListener('pointercancel', clearPointerStart, true);
    };
  }, []);

  return null;
}
