import { useEffect, useState } from 'react';
import { useAppSelector } from '../../store/hooks.ts';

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
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-sky-100/70 dark:bg-sky-950/80"
    >
      <span className="sr-only">Loading live data</span>
      <span className="api-fetch-progress block h-full w-1/3 rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-sky-500" aria-hidden="true" />
    </div>
  );
}
