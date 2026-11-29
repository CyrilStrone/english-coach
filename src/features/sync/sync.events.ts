export type SyncCollection = 'tests' | 'attempts' | 'cardSessions' | 'theoryDrills' | 'theorySessions';

export interface SyncChangeLike {
  type: 'insert' | 'update' | 'delete';
  value?: { status?: string };
  previousValue?: { status?: string };
}

/**
 * Sync only on meaningful local events:
 * - a generated test, deck, or drill appears;
 * - a run is finished or left;
 * - an attempt is saved.
 *
 * Deletes are ignored on purpose: clearing local data must not wipe the
 * remote snapshot through auto-sync.
 */
export function isSyncWorthyChange(collection: SyncCollection, change: SyncChangeLike) {
  if (change.type === 'delete') return false;

  if (collection === 'attempts' || collection === 'theoryDrills') {
    return change.type === 'insert';
  }

  if (collection === 'tests') {
    if (change.type === 'insert') return change.value?.status === 'ready';
    return change.value?.status === 'completed' && change.previousValue?.status !== 'completed';
  }

  if (change.type === 'insert') return true;

  const nextStatus = change.value?.status;
  return (nextStatus === 'completed' || nextStatus === 'incomplete') && nextStatus !== change.previousValue?.status;
}

const SYNC_EVENT_NAME = 'english-coach:sync-event';

/**
 * Ask auto-sync to run after a lifecycle event that is not visible in a
 * collection status change, such as leaving an unfinished written test.
 */
export function notifySyncEvent() {
  window.dispatchEvent(new Event(SYNC_EVENT_NAME));
}

export function subscribeSyncEvents(listener: () => void) {
  window.addEventListener(SYNC_EVENT_NAME, listener);
  return () => window.removeEventListener(SYNC_EVENT_NAME, listener);
}
