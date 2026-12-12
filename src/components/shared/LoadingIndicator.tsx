type LoadingIndicatorProps = {
  size?: 'small' | 'medium' | 'large';
  className?: string;
};

const spinnerSizes = {
  small: 'h-5 w-5 border-2',
  medium: 'h-9 w-9 border-[3px]',
  large: 'h-12 w-12 border-[3px]',
};

export function LoadingIndicator({ size = 'medium', className = '' }: LoadingIndicatorProps) {
  const spinnerSize = spinnerSizes[size];

  return (
    <div role="status" aria-label="Loading" className={`flex items-center justify-center ${className}`}>
      <span className={`relative inline-flex shrink-0 ${spinnerSize}`}>
        <span className="absolute inset-0 rounded-full border-slate-200 dark:border-slate-700" />
        <span className="absolute inset-0 rounded-full border-transparent border-t-sky-600 border-r-cyan-400 motion-safe:animate-spin dark:border-t-cyan-300 dark:border-r-sky-400" />
        <span className="absolute inset-[35%] rounded-full bg-sky-500/20 blur-[2px] motion-safe:animate-pulse dark:bg-cyan-300/25" />
      </span>
      <span className="sr-only">Loading</span>
    </div>
  );
}
