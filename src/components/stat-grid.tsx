import { Card } from '@local/components/ui/card';
import { cn } from '@local/lib/utils';

import type { LucideIcon } from 'lucide-react';

export interface StatItem {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'warning';
  className?: string;
}

/** KPI row used on the progress page. Labels reserve two lines so every value starts at the same height. */
export function StatGrid({ items }: { items: StatItem[] }) {
  return (
    <div className='grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-5'>
      {items.map((item) => (
        <StatCard key={item.label} {...item} />
      ))}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint, tone = 'default', className }: StatItem) {
  return (
    <Card
      className={cn(
        'h-full justify-between gap-0 p-4',
        tone === 'warning' && 'border-warning/40 bg-warning/5',
        className,
      )}
    >
      <div className='flex items-start justify-between gap-2'>
        <div className='min-w-0'>
          <p className='min-h-8 text-[11px] leading-4 font-medium tracking-wide text-muted-foreground uppercase'>
            {label}
          </p>
          <p className='mt-1 text-2xl leading-none font-semibold tabular-nums'>{value}</p>
        </div>
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground',
            tone === 'warning' && 'border-warning/30 bg-warning/10 text-warning',
          )}
        >
          <Icon className='size-4' />
        </span>
      </div>
      {hint && <p className='mt-2 text-[11px] leading-4 text-muted-foreground'>{hint}</p>}
    </Card>
  );
}
