import { cn } from '@local/lib/utils';

import type { ReactNode } from 'react';

/** The shared card-selection anatomy used by topics and the review mix. */
export function SelectCard({
  active,
  onSelect,
  className,
  children,
}: {
  active: boolean;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        'w-full rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow]',
        active
          ? 'border-primary/50 bg-accent/40 shadow-sm ring-1 ring-primary/10'
          : 'bg-background hover:border-primary/30 hover:bg-accent/20',
        className,
      )}
      onClick={onSelect}
      type='button'
    >
      {children}
    </button>
  );
}
