type SpinnerSize = 'sm' | 'md' | 'lg';

const SIZE_PX: Record<SpinnerSize, { px: number; stroke: number }> = {
  sm: { px: 16, stroke: 2.5 },
  md: { px: 28, stroke: 3 },
  lg: { px: 40, stroke: 3.25 },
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
  const { px, stroke } = SIZE_PX[size];
  const radius = (px - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
      className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}
    >
      <svg
        width={px}
        height={px}
        viewBox={`0 0 ${px} ${px}`}
        fill="none"
        className="shrink-0 animate-spin"
        style={{ animationDuration: '0.85s' }}
        aria-hidden="true"
      >
        <circle
          cx={px / 2}
          cy={px / 2}
          r={radius}
          stroke="#a7f3d0"
          strokeOpacity="0.65"
          strokeWidth={stroke}
        />
        <circle
          cx={px / 2}
          cy={px / 2}
          r={radius}
          stroke="#0C3B32"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference * 0.28} ${circumference * 0.72}`}
        />
      </svg>
      {label ? (
        <span className="text-xs font-semibold tracking-wide text-ink-secondary">{label}</span>
      ) : (
        <span className="sr-only">Loading...</span>
      )}
    </div>
  );
}
