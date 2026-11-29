import type { CardSessionStatus } from '@local/features/cards/cards.schema';
import type { GeneratedTest } from '@local/features/tests/test.schema';
import type { TheorySessionStatus } from '@local/features/theory-drills/theory-drill.schema';

/** One lifecycle for every activity type, regardless of the stored status names. */
export const ACTIVITY_STATUSES = ['not_started', 'in_progress', 'completed'] as const;

export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export function fromTestStatus(status: GeneratedTest['status']): ActivityStatus {
  if (status === 'completed') return 'completed';
  if (status === 'in_progress') return 'in_progress';
  return 'not_started';
}

export function fromSessionStatus(status: CardSessionStatus | TheorySessionStatus): ActivityStatus {
  if (status === 'completed') return 'completed';
  if (status === 'incomplete') return 'in_progress';
  return 'not_started';
}
