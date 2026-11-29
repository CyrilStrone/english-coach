import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';

import { ArrowRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** A single row in every "recent activity" list. */
export function HistoryRow({
  title,
  badge,
  meta,
  value,
  onSelect,
}: {
  title: string;
  badge?: ReactNode;
  meta: ReactNode;
  value?: ReactNode;
  onSelect: () => void;
}) {
  return (
    <button
      className='flex w-full items-center justify-between gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:text-primary'
      onClick={onSelect}
      type='button'
    >
      <span className='min-w-0'>
        <span className='flex min-w-0 items-center gap-2'>
          <span className='truncate text-sm font-medium'>{title}</span>
          {badge}
        </span>
        <span className='mt-0.5 block text-xs text-muted-foreground'>{meta}</span>
      </span>
      <span className='flex shrink-0 items-center gap-2 text-sm'>
        {value}
        <ArrowRight className='size-4 text-muted-foreground' />
      </span>
    </button>
  );
}

export function HistoryEmpty({
  children,
  action,
  icon: Icon,
}: {
  children: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className='flex flex-col items-center gap-3 rounded-xl border border-dashed p-6 text-center'>
      {Icon && (
        <span className='flex size-10 items-center justify-center rounded-full bg-accent'>
          <Icon className='size-4 text-primary' />
        </span>
      )}
      <p className='text-sm text-muted-foreground'>{children}</p>
      {action}
    </div>
  );
}

/** One shell for every history list: header, rows or an empty state, show-more footer. */
export function HistoryCard({
  icon,
  title,
  description,
  action,
  isEmpty,
  empty,
  emptyAction,
  footer,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  isEmpty: boolean;
  empty: ReactNode;
  emptyAction?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const Icon = icon;

  return (
    <Card>
      <CardHeader className='flex items-start justify-between gap-3'>
        <div className='min-w-0 space-y-1.5'>
          <CardTitle className='flex items-center gap-2'>
            <Icon className='size-4 text-primary' />
            {title}
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent>
        {isEmpty ? (
          <HistoryEmpty action={emptyAction} icon={icon}>
            {empty}
          </HistoryEmpty>
        ) : (
          <>
            <div className='divide-y'>{children}</div>
            {footer}
          </>
        )}
      </CardContent>
    </Card>
  );
}
