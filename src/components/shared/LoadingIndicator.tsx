type LoadingIndicatorProps = {
  size?: 'small' | 'medium' | 'large';
  className?: string;
};

const spinnerSizes = {
  small: 'h-5 w-5',
  medium: 'h-9 w-9',
  large: 'h-12 w-12',
};

export function LoadingIndicator({ size = 'medium', className = '' }: LoadingIndicatorProps) {
  const spinnerSize = spinnerSizes[size];

  return (
    <div role="status" aria-label="Loading" className={`flex items-center justify-center ${className}`}>
      <span aria-hidden="true" className={`loading-spinner shrink-0 ${spinnerSize}`} />
      <span className="sr-only">Loading</span>
    </div>
  );
}
