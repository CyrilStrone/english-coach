import { ActivityStatusBadge } from '@local/components/activity-status-badge';
import { HistoryCard, HistoryRow } from '@local/components/history-row';
import type { ActivityStatus } from '@local/features/activity/activity.status';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface ProgressHistoryItem {
  id: string;
  title: string;
  status: ActivityStatus;
  meta: ReactNode;
  value?: ReactNode;
  onSelect: () => void;
}

/**
 * One history card for tests, decks and theory reviews.
 * The row anatomy is fixed here: unfinished items get a badge, finished items
 * show their value, and the arrow is the only affordance on the right.
 */
export function ProgressHistoryCard({
  icon,
  title,
  description,
  items,
  empty,
  emptyAction,
  footer,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  items: ProgressHistoryItem[];
  empty: ReactNode;
  emptyAction?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <HistoryCard
      description={description}
      empty={empty}
      emptyAction={emptyAction}
      footer={footer}
      icon={icon}
      isEmpty={items.length === 0}
      title={title}
    >
      {items.map((item) => (
        <HistoryRow
          badge={item.status === 'completed' ? undefined : <ActivityStatusBadge status={item.status} />}
          key={item.id}
          meta={item.meta}
          onSelect={item.onSelect}
          title={item.title}
          value={item.status === 'completed' ? item.value : undefined}
        />
      ))}
    </HistoryCard>
  );
}
