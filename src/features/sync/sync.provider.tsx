import { useTheme } from '@local/contexts/context-theme';
import { readStoredAppearance } from '@local/features/appearance/appearance.storage';
import {
  InstalledPackSchema,
  type InstalledTestSet,
  InstalledTestSetSchema,
  PackAttemptSchema,
} from '@local/features/packs/packs.schema';
import { PracticeSessionSchema } from '@local/features/practice/practice.schema';
import { AppSettingsSchema } from '@local/features/settings/settings.schema';
import type { AppStorage } from '@local/features/storage/storage.collections';
import { useStorage } from '@local/features/storage/storage.provider';

import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';

import { isSyncWorthyChange, type SyncCollection, subscribeSyncEvents } from './sync.events';
import {
  ensurePrivateRepo,
  GitHubError,
  type RemoteSyncFile,
  readRemoteFile,
  readRemoteFileAt,
  writeRemoteFile,
} from './sync.github';
import {
  SYNC_SCHEMA_VERSION,
  type SyncConfig,
  type SyncData,
  type SyncFile,
  type SyncPreferences,
} from './sync.schema';
import {
  getDeviceId,
  isSyncConfigValid,
  readSyncConfig,
  readSyncPreferences,
  readSyncState,
  writeSyncConfig,
  writeSyncPreferences,
  writeSyncState,
} from './sync.storage';
import { decideSyncAction, hashSyncData, isSyncDataEmpty } from './sync.utils';

const EVENT_SYNC_DELAY_MS = 1200;
const SYNC_TOAST_ID = 'sync-status';
const SUPPRESS_EVENTS_MS = 3000;

interface SyncConflict {
  local: SyncData;
  remote: RemoteSyncFile;
}

interface SyncContextValue {
  syncing: boolean;
  lastSync: string | null;
  preferences: SyncPreferences;
  setPreferences: (patch: Partial<SyncPreferences>) => void;
  syncNow: (config?: SyncConfig) => Promise<void>;
  restoreVersion: (config: SyncConfig, ref: string) => Promise<void>;
  conflict: SyncConflict | null;
  error: string | null;
  dismissError: () => void;
  resolveUseLocal: () => Promise<void>;
  resolveUseRemote: () => Promise<void>;
}

type SyncOrigin = 'manual' | 'launch' | 'event';

const SyncContext = createContext<SyncContextValue | null>(null);

interface ReplaceableCollection<T extends { id: string }> {
  delete(keys: string[]): { when(state: 'settled'): Promise<unknown> };
  insert(values: T[]): { when(state: 'settled'): Promise<unknown> };
  toArray: T[];
}

function buildLocalData(storage: AppStorage): SyncData | null {
  const settings = storage.settings.get('app');
  if (!settings) return null;

  return {
    settings: AppSettingsSchema.parse(settings),
    appearance: readStoredAppearance(),
    packs: z.array(InstalledPackSchema).parse(storage.packs.toArray),
    packTestSets: z.array(InstalledTestSetSchema).parse(storage.packTestSets.toArray),
    packAttempts: z.array(PackAttemptSchema).parse(storage.packAttempts.toArray),
    practiceSessions: z.array(PracticeSessionSchema).parse(storage.practiceSessions.toArray),
  };
}

async function replaceRows<T extends { id: string }>(collection: ReplaceableCollection<T>, next: T[]) {
  const current = collection.toArray;
  if (current.length > 0) {
    await collection.delete(current.map((row) => row.id)).when('settled');
  }
  if (next.length > 0) {
    await collection.insert(next).when('settled');
  }
}

async function replacePackTestSets(collection: AppStorage['packTestSets'], next: InstalledTestSet[]) {
  const current = collection.toArray;
  if (current.length > 0) {
    await collection.delete(current.map((row) => row.key)).when('settled');
  }
  if (next.length > 0) {
    await collection.insert(next).when('settled');
  }
}

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : String(reason);
}

function buildFile(data: SyncData): SyncFile {
  return {
    schemaVersion: SYNC_SCHEMA_VERSION,
    deviceId: getDeviceId(),
    generatedAt: new Date().toISOString(),
    data,
  };
}

export function ProviderSync({ children }: PropsWithChildren) {
  const { t } = useTranslation('translation', { keyPrefix: 'sync' });
  const storage = useStorage();
  const { setPrimary, setTheme } = useTheme();

  const [syncing, setSyncing] = useState(false);
  const [preferences, setPreferencesState] = useState<SyncPreferences>(readSyncPreferences);
  const [lastSync, setLastSync] = useState<string | null>(readSyncState()?.syncedAt ?? null);
  const [conflict, setConflict] = useState<SyncConflict | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runningRef = useRef(false);
  const suppressUntilRef = useRef(0);
  const eventTimerRef = useRef<number | null>(null);
  const pendingLaunchRef = useRef(false);
  const pendingEventRef = useRef(false);
  const blockedRef = useRef(false);
  blockedRef.current = Boolean(conflict || error);
  const syncRef = useRef<(config?: SyncConfig, origin?: SyncOrigin) => Promise<void>>(async () => {});
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;

  const applyData = useCallback(
    async (data: SyncData) => {
      suppressUntilRef.current = Date.now() + SUPPRESS_EVENTS_MS;
      if (eventTimerRef.current !== null) {
        window.clearTimeout(eventTimerRef.current);
        eventTimerRef.current = null;
      }

      const existingSettings = storage.settings.get('app');
      if (existingSettings) {
        await storage.settings
          .update('app', (draft) => {
            Object.assign(draft, data.settings);
          })
          .when('settled');
      } else {
        await storage.settings.insert(data.settings).when('settled');
      }

      await replaceRows(storage.packs, data.packs);
      await replacePackTestSets(storage.packTestSets, data.packTestSets);
      await replaceRows(storage.packAttempts, data.packAttempts);
      await replaceRows(storage.practiceSessions, data.practiceSessions);

      setPrimary(data.appearance.primary);
      setTheme(data.appearance.theme);
    },
    [setPrimary, setTheme, storage],
  );

  const markSynced = useCallback((sha: string, localHash: string, remoteHash: string) => {
    const syncedAt = new Date().toISOString();
    writeSyncState({ lastLocalHash: localHash, lastRemoteHash: remoteHash, sha, syncedAt });
    setLastSync(syncedAt);
  }, []);

  const syncNow = useCallback(
    async (overrideConfig?: SyncConfig, origin: SyncOrigin = 'manual') => {
      if (runningRef.current || conflict || error) return;

      const config = overrideConfig ?? readSyncConfig();
      if (!isSyncConfigValid(config)) return;

      if (!navigator.onLine) {
        setError(t('errors.offline'));
        return;
      }

      const localData = buildLocalData(storage);
      if (!localData) {
        setError(t('errors.noSettings'));
        return;
      }

      const notify = origin !== 'event' && preferencesRef.current.notifications;

      runningRef.current = true;
      setSyncing(true);
      setError(null);
      if (notify) toast.loading(t('syncing'), { id: SYNC_TOAST_ID });

      try {
        writeSyncConfig(config);
        await ensurePrivateRepo(config);

        const localHash = hashSyncData(localData);
        const remote = await readRemoteFile(config);
        const state = readSyncState();

        if (!remote) {
          const sha = await writeRemoteFile(config, buildFile(localData));
          markSynced(sha, localHash, localHash);
          if (notify) toast.success(t('pushed'), { id: SYNC_TOAST_ID });
          return;
        }

        const remoteHash = hashSyncData(remote.file.data);
        const action = decideSyncAction({
          lastLocalHash: state?.lastLocalHash,
          lastRemoteHash: state?.lastRemoteHash,
          localHash,
          localHasProgress: !isSyncDataEmpty(localData),
          remoteHash,
          remoteHasProgress: !isSyncDataEmpty(remote.file.data),
        });

        if (action === 'none') {
          markSynced(remote.sha, localHash, remoteHash);
          if (notify) toast.message(t('alreadySynced'), { id: SYNC_TOAST_ID });
          return;
        }

        if (action === 'pull') {
          await applyData(remote.file.data);
          markSynced(remote.sha, remoteHash, remoteHash);
          if (notify) toast.success(t('pulled'), { id: SYNC_TOAST_ID });
          return;
        }

        if (action === 'push') {
          const sha = await writeRemoteFile(config, buildFile(localData), remote.sha);
          markSynced(sha, localHash, localHash);
          if (notify) toast.success(t('pushed'), { id: SYNC_TOAST_ID });
          return;
        }

        toast.dismiss(SYNC_TOAST_ID);
        setConflict({ local: localData, remote });
      } catch (reason) {
        if (reason instanceof GitHubError && reason.message === 'repository_not_private') {
          toast.dismiss(SYNC_TOAST_ID);
          setError(t('errors.privateRepo'));
          return;
        }

        if (reason instanceof GitHubError && reason.message === 'snapshot_incompatible') {
          toast.dismiss(SYNC_TOAST_ID);
          setError(t('errors.incompatibleRemote'));
          return;
        }

        if (reason instanceof GitHubError && (reason.status === 409 || reason.status === 422)) {
          try {
            const remote = await readRemoteFile(config);
            if (remote) {
              toast.dismiss(SYNC_TOAST_ID);
              setConflict({ local: localData, remote });
              return;
            }
          } catch {
            /* fall through to the visible error */
          }
        }

        toast.dismiss(SYNC_TOAST_ID);
        setError(
          reason instanceof GitHubError && (reason.status === 409 || reason.status === 422)
            ? t('errors.fileChanged')
            : errorMessage(reason),
        );
      } finally {
        runningRef.current = false;
        setSyncing(false);

        if (pendingEventRef.current) {
          pendingEventRef.current = false;
          if (preferencesRef.current.autoOnEvent && navigator.onLine && isSyncConfigValid(readSyncConfig())) {
            window.setTimeout(() => {
              if (!runningRef.current) void syncRef.current(undefined, 'event');
            }, EVENT_SYNC_DELAY_MS);
          }
        }
      }
    },
    [applyData, conflict, error, markSynced, storage, t],
  );

  syncRef.current = syncNow;

  const restoreVersion = useCallback(
    async (overrideConfig: SyncConfig, ref: string) => {
      if (runningRef.current || conflict) throw new Error(t('errors.busy'));
      if (!navigator.onLine) throw new Error(t('errors.offline'));

      runningRef.current = true;
      setSyncing(true);
      const notify = preferencesRef.current.notifications;
      if (notify) toast.loading(t('syncing'), { id: SYNC_TOAST_ID });

      try {
        writeSyncConfig(overrideConfig);
        await ensurePrivateRepo(overrideConfig);

        const target = await readRemoteFileAt(overrideConfig, ref);
        if (!target) throw new Error(t('errors.versionMissing'));

        const current = await readRemoteFile(overrideConfig);
        const file = buildFile(target.file.data);
        const message = `restore: ${ref.slice(0, 7)}`;
        let sha: string;
        try {
          sha = await writeRemoteFile(overrideConfig, file, current?.sha, message);
        } catch (reason) {
          if (!(reason instanceof GitHubError) || (reason.status !== 409 && reason.status !== 422)) throw reason;
          const latest = await readRemoteFile(overrideConfig);
          sha = await writeRemoteFile(overrideConfig, file, latest?.sha, message);
        }

        await applyData(target.file.data);
        const hash = hashSyncData(target.file.data);
        markSynced(sha, hash, hash);
        if (notify) toast.success(t('restored'), { id: SYNC_TOAST_ID });
      } catch (reason) {
        toast.dismiss(SYNC_TOAST_ID);
        throw reason;
      } finally {
        runningRef.current = false;
        setSyncing(false);
      }
    },
    [applyData, conflict, markSynced, t],
  );

  const setPreferences = useCallback((patch: Partial<SyncPreferences>) => {
    const next = { ...preferencesRef.current, ...patch };
    preferencesRef.current = next;
    writeSyncPreferences(next);
    setPreferencesState(next);
  }, []);

  const scheduleEventSync = useCallback(() => {
    if (!preferencesRef.current.autoOnEvent) return;
    if (Date.now() < suppressUntilRef.current) return;
    if (blockedRef.current) {
      pendingEventRef.current = true;
      return;
    }
    if (!navigator.onLine) {
      pendingEventRef.current = true;
      return;
    }
    if (!isSyncConfigValid(readSyncConfig())) return;

    if (eventTimerRef.current !== null) window.clearTimeout(eventTimerRef.current);
    eventTimerRef.current = window.setTimeout(() => {
      eventTimerRef.current = null;
      if (runningRef.current) {
        pendingEventRef.current = true;
        return;
      }
      void syncRef.current(undefined, 'event');
    }, EVENT_SYNC_DELAY_MS);
  }, []);

  const resumePendingSync = useCallback(() => {
    if (!pendingEventRef.current) return;
    if (!preferencesRef.current.autoOnEvent) return;
    if (!navigator.onLine || !isSyncConfigValid(readSyncConfig())) return;

    window.setTimeout(() => {
      if (blockedRef.current || runningRef.current) return;
      pendingEventRef.current = false;
      void syncRef.current(undefined, 'event');
    }, EVENT_SYNC_DELAY_MS);
  }, []);

  const dismissError = useCallback(() => {
    setError(null);
    resumePendingSync();
  }, [resumePendingSync]);

  useEffect(() => {
    const handleChanges = (name: SyncCollection) => (changes: Array<{ type: 'insert' | 'update' | 'delete' }>) => {
      if (changes.some((change) => isSyncWorthyChange(name, change))) scheduleEventSync();
    };

    const subscriptions = [
      storage.packs.subscribeChanges(handleChanges('packs')),
      storage.packTestSets.subscribeChanges(handleChanges('packTestSets')),
      storage.packAttempts.subscribeChanges(handleChanges('packAttempts')),
      storage.practiceSessions.subscribeChanges(handleChanges('practiceSessions')),
    ];

    return () => {
      for (const subscription of subscriptions) subscription.unsubscribe();
    };
  }, [scheduleEventSync, storage]);

  useEffect(() => {
    return subscribeSyncEvents(scheduleEventSync);
  }, [scheduleEventSync]);

  useEffect(() => {
    if (!readSyncPreferences().autoOnLaunch) return;

    if (!navigator.onLine) {
      pendingLaunchRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      void syncRef.current(undefined, 'launch');
    }, 800);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onOnline = () => {
      if (pendingLaunchRef.current) {
        pendingLaunchRef.current = false;
        if (readSyncPreferences().autoOnLaunch) void syncRef.current(undefined, 'launch');
        return;
      }

      if (pendingEventRef.current) {
        pendingEventRef.current = false;
        if (readSyncPreferences().autoOnEvent && isSyncConfigValid(readSyncConfig())) {
          void syncRef.current(undefined, 'event');
        }
      }
    };

    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const resolveUseRemote = useCallback(async () => {
    if (!conflict) return;

    setSyncing(true);
    const notify = preferencesRef.current.notifications;
    if (notify) toast.loading(t('syncing'), { id: SYNC_TOAST_ID });
    try {
      await applyData(conflict.remote.file.data);
      const remoteHash = hashSyncData(conflict.remote.file.data);
      markSynced(conflict.remote.sha, remoteHash, remoteHash);
      setConflict(null);
      resumePendingSync();
      if (notify) toast.success(t('pulled'), { id: SYNC_TOAST_ID });
    } catch (reason) {
      setConflict(null);
      setError(errorMessage(reason));
      toast.dismiss(SYNC_TOAST_ID);
    } finally {
      setSyncing(false);
    }
  }, [applyData, conflict, markSynced, resumePendingSync, t]);

  const resolveUseLocal = useCallback(async () => {
    if (!conflict) return;

    const config = readSyncConfig();
    if (!isSyncConfigValid(config)) {
      setConflict(null);
      setError(t('errors.notConfigured'));
      return;
    }

    setSyncing(true);
    const notify = preferencesRef.current.notifications;
    if (notify) toast.loading(t('syncing'), { id: SYNC_TOAST_ID });
    try {
      const file = buildFile(conflict.local);
      let sha: string;
      try {
        sha = await writeRemoteFile(config, file, conflict.remote.sha);
      } catch (reason) {
        if (!(reason instanceof GitHubError) || (reason.status !== 409 && reason.status !== 422)) throw reason;
        const latest = await readRemoteFile(config);
        sha = await writeRemoteFile(config, file, latest?.sha);
      }

      const localHash = hashSyncData(conflict.local);
      markSynced(sha, localHash, localHash);
      setConflict(null);
      resumePendingSync();
      if (notify) toast.success(t('pushed'), { id: SYNC_TOAST_ID });
    } catch (reason) {
      setConflict(null);
      setError(
        reason instanceof GitHubError && (reason.status === 409 || reason.status === 422)
          ? t('errors.fileChanged')
          : errorMessage(reason),
      );
      toast.dismiss(SYNC_TOAST_ID);
    } finally {
      setSyncing(false);
    }
  }, [conflict, markSynced, resumePendingSync, t]);

  return (
    <SyncContext.Provider
      value={{
        syncing,
        lastSync,
        preferences,
        setPreferences,
        syncNow,
        restoreVersion,
        conflict,
        error,
        dismissError,
        resolveUseLocal,
        resolveUseRemote,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used within ProviderSync');
  return context;
}
