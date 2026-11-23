import { cn } from '@local/lib/utils';

export function ScoreRing({
  value,
  size = 120,
  strokeWidth = 10,
  label,
  className,
}: {
  value: number | null;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
}) {
  const safe = Math.max(0, Math.min(100, value ?? 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        aria-hidden='true'
        className='-rotate-90'
        focusable='false'
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        width={size}
      >
        <circle
          className='stroke-secondary'
          cx={size / 2}
          cy={size / 2}
          fill='none'
          r={radius}
          strokeWidth={strokeWidth}
        />
        <circle
          className='stroke-primary transition-[stroke-dashoffset] duration-500'
          cx={size / 2}
          cy={size / 2}
          fill='none'
          r={radius}
          strokeLinecap='round'
          strokeWidth={strokeWidth}
          style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
        />
      </svg>
      <div className='absolute inset-0 flex flex-col items-center justify-center'>
        <span className='text-2xl font-semibold tabular-nums'>{value === null ? '—' : Math.round(value)}</span>
        {label && (
          <span className='text-[10px] font-medium tracking-wide text-muted-foreground uppercase'>{label}</span>
        )}
      </div>
    </div>
  );
}
