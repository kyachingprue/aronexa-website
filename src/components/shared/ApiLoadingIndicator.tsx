import { useEffect, useState } from 'react';
import { useAppSelector } from '../../store/hooks.ts';
import { LoadingIndicator } from './LoadingIndicator.tsx';

export function ApiLoadingIndicator() {
  const hasPendingQuery = useAppSelector((state) =>
    Object.values(state.aeronexaApi.queries).some((query) => query?.status === 'pending')
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setVisible(hasPendingQuery),
      hasPendingQuery ? 140 : 260
    );
    return () => window.clearTimeout(timer);
  }, [hasPendingQuery]);

  if (!visible) return null;

  return (
    <LoadingIndicator
      size="small"
      className="pointer-events-none fixed left-1/2 top-4 z-[100] -translate-x-1/2 rounded-full border border-slate-200/80 bg-white/90 p-2.5 shadow-lg shadow-slate-900/10 backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/90 dark:shadow-black/20"
    />
  );
}
