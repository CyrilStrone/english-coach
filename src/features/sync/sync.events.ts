export type SyncCollection = 'packs' | 'packTestSets' | 'packAttempts' | 'practiceSessions';

export interface SyncChangeLike {
  type: 'insert' | 'update' | 'delete';
  value?: { status?: string };
  previousValue?: { status?: string };
}

/**
 * Sync on content and result changes. Deletes are ignored so clearing local
 * data does not wipe the remote snapshot through auto-sync.
 */
export function isSyncWorthyChange(collection: SyncCollection, change: SyncChangeLike) {
  if (change.type === 'delete') return false;
  if (collection === 'packAttempts') return change.type === 'insert';
  return true;
}

const SYNC_EVENT_NAME = 'openstudia:sync-event';

/** Ask auto-sync to run after a lifecycle event that has no collection change. */
export function notifySyncEvent() {
  window.dispatchEvent(new Event(SYNC_EVENT_NAME));
}

export function subscribeSyncEvents(listener: () => void) {
  window.addEventListener(SYNC_EVENT_NAME, listener);
  return () => window.removeEventListener(SYNC_EVENT_NAME, listener);
}
