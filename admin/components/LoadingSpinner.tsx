type SpinnerSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<SpinnerSize, { ring: string; border: string }> = {
  sm: { ring: 'h-4 w-4', border: 'border-2' },
  md: { ring: 'h-7 w-7', border: 'border-[2.5px]' },
  lg: { ring: 'h-10 w-10', border: 'border-[3px]' },
};

export function LoadingSpinner({
  size = 'md',
  label,
  className = '',
}: {
  size?: SpinnerSize;
  label?: string;
  className?: string;
}) {
  const { ring, border } = SIZE_CLASSES[size];
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
      className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}
    >
      <span className={`relative inline-block shrink-0 ${ring}`} aria-hidden="true">
        <span className={`block h-full w-full rounded-full border-emerald-200/80 ${border}`} />
        <span
          className={`absolute inset-0 block h-full w-full animate-spin rounded-full border-transparent border-t-[#0C3B32] ${border}`}
        />
      </span>
      {label ? (
        <span className="text-xs font-semibold tracking-wide text-ink-secondary">{label}</span>
      ) : (
        <span className="sr-only">Loading...</span>
      )}
    </div>
  );
}
