import { cn } from '@local/lib/utils';

import type { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className='space-y-1.5'>
        {eyebrow && <p className='text-xs font-semibold tracking-[0.18em] text-primary uppercase'>{eyebrow}</p>}
        <h1 className='text-3xl font-semibold tracking-tight sm:text-4xl'>{title}</h1>
        {description && <p className='max-w-2xl text-sm leading-6 text-muted-foreground'>{description}</p>}
      </div>
      {actions && <div className='flex shrink-0 flex-wrap items-center gap-2'>{actions}</div>}
    </div>
  );
}
