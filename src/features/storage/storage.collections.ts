import { InstalledPackSchema, InstalledTestSetSchema, PackAttemptSchema } from '@local/features/packs/packs.schema';
import { PracticeSessionSchema } from '@local/features/practice/practice.schema';
import type { AppSettings } from '@local/features/settings/settings.schema';

import {
  createCollection,
  createIndexedDB,
  type IndexedDBInstance,
  indexedDBCollectionOptions,
  localStorageCollectionOptions,
} from '@tanstack/react-db';

import { AppSettingsSchema, createDefaultSettings } from '../settings/settings.schema';

function createSettingsCollection() {
  return createCollection(
    localStorageCollectionOptions({
      storageKey: 'openstudia:settings:v1',
      schema: AppSettingsSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createPacksCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'packs',
      schema: InstalledPackSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createPackTestSetsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'pack-test-sets',
      schema: InstalledTestSetSchema,
      getKey: (item) => item.key,
    }),
  );
}

function createPackAttemptsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'pack-attempts',
      schema: PackAttemptSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createPracticeSessionsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'practice-sessions',
      schema: PracticeSessionSchema,
      getKey: (item) => item.id,
    }),
  );
}

export type SettingsCollection = ReturnType<typeof createSettingsCollection>;
export type PacksCollection = ReturnType<typeof createPacksCollection>;
export type PackTestSetsCollection = ReturnType<typeof createPackTestSetsCollection>;
export type PackAttemptsCollection = ReturnType<typeof createPackAttemptsCollection>;
export type PracticeSessionsCollection = ReturnType<typeof createPracticeSessionsCollection>;

export interface AppStorage {
  db: IndexedDBInstance;
  settings: SettingsCollection;
  packs: PacksCollection;
  packTestSets: PackTestSetsCollection;
  packAttempts: PackAttemptsCollection;
  practiceSessions: PracticeSessionsCollection;
}

let storagePromise: Promise<AppStorage> | null = null;

function readLegacySettings() {
  try {
    const raw = window.localStorage.getItem('english-coach:settings:v1');
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { 's:app'?: { data?: Record<string, unknown> } };
    const data = parsed['s:app']?.data;
    if (!data) return null;

    const result = AppSettingsSchema.safeParse({
      ...createDefaultSettings(),
      ...data,
      id: 'app',
    });

    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

async function initStorage(): Promise<AppStorage> {
  const db = await createIndexedDB({
    name: 'openstudia',
    version: 2,
    stores: ['packs', 'pack-test-sets', 'pack-attempts', 'practice-sessions'],
  });

  const settings = createSettingsCollection();
  const packs = createPacksCollection(db);
  const packTestSets = createPackTestSetsCollection(db);
  const packAttempts = createPackAttemptsCollection(db);
  const practiceSessions = createPracticeSessionsCollection(db);

  await Promise.all([
    settings.preload(),
    packs.preload(),
    packTestSets.preload(),
    packAttempts.preload(),
    practiceSessions.preload(),
  ]);

  const legacyAttempts = packAttempts.toArray.filter((row) => !PackAttemptSchema.safeParse(row).success);
  if (legacyAttempts.length > 0) {
    await packAttempts.delete(legacyAttempts.map((row) => row.id)).when('settled');
  }

  if (!settings.get('app')) {
    await settings.insert(readLegacySettings() ?? createDefaultSettings()).when('settled');
  }

  window.localStorage.removeItem('english-coach:settings:v1');

  return { db, packAttempts, packs, packTestSets, practiceSessions, settings };
}

export function getAppStorage(): Promise<AppStorage> {
  if (!storagePromise) {
    storagePromise = initStorage().catch((error) => {
      storagePromise = null;
      throw error;
    });
  }

  return storagePromise;
}

export type { AppSettings };
