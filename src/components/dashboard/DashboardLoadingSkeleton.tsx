const skeletonCard =
  'rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900';
const shimmer =
  'animate-pulse rounded-md bg-slate-200/80 motion-reduce:animate-none dark:bg-slate-800';

export function DashboardLoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading workspace data" className="space-y-6">
      <span className="sr-only">Loading workspace data</span>
      <div className={`${shimmer} h-7 w-56`} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={skeletonCard}>
            <div className={`${shimmer} h-3 w-24`} />
            <div className={`${shimmer} mt-4 h-7 w-32`} />
            <div className={`${shimmer} mt-3 h-3 w-20`} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className={`${skeletonCard} space-y-5 xl:col-span-8`}>
          <div className={`${shimmer} h-4 w-48`} />
          <div className={`${shimmer} h-56 w-full rounded-lg`} />
        </div>
        <div className={`${skeletonCard} space-y-4 xl:col-span-4`}>
          <div className={`${shimmer} h-4 w-36`} />
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className={`${shimmer} h-10 w-full rounded-lg`} />
          ))}
        </div>
      </div>
    </div>
  );
}
