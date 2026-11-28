import { CardSessionSchema } from '@local/features/cards/cards.schema';
import type { AppSettings } from '@local/features/settings/settings.schema';
import type { Attempt, GeneratedTest } from '@local/features/tests/test.schema';
import { TheoryDrillSchema, TheorySessionSchema } from '@local/features/theory-drills/theory-drill.schema';

import {
  createCollection,
  createIndexedDB,
  type IndexedDBInstance,
  indexedDBCollectionOptions,
  localStorageCollectionOptions,
} from '@tanstack/react-db';

import { AppSettingsSchema, createDefaultSettings } from '../settings/settings.schema';
import { AttemptSchema, GeneratedTestSchema } from '../tests/test.schema';

function createSettingsCollection() {
  return createCollection(
    localStorageCollectionOptions({
      storageKey: 'english-coach:settings:v2',
      schema: AppSettingsSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createTestsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'tests',
      schema: GeneratedTestSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createAttemptsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'attempts',
      schema: AttemptSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createCardSessionsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'card-sessions',
      schema: CardSessionSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createTheoryDrillsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'theory-drills',
      schema: TheoryDrillSchema,
      getKey: (item) => item.id,
    }),
  );
}

function createTheorySessionsCollection(db: IndexedDBInstance) {
  return createCollection(
    indexedDBCollectionOptions({
      db,
      name: 'theory-sessions',
      schema: TheorySessionSchema,
      getKey: (item) => item.id,
    }),
  );
}

export type SettingsCollection = ReturnType<typeof createSettingsCollection>;
export type TestsCollection = ReturnType<typeof createTestsCollection>;
export type AttemptsCollection = ReturnType<typeof createAttemptsCollection>;
export type CardSessionsCollection = ReturnType<typeof createCardSessionsCollection>;
export type TheoryDrillsCollection = ReturnType<typeof createTheoryDrillsCollection>;
export type TheorySessionsCollection = ReturnType<typeof createTheorySessionsCollection>;

export interface AppStorage {
  db: IndexedDBInstance;
  settings: SettingsCollection;
  tests: TestsCollection;
  attempts: AttemptsCollection;
  cardSessions: CardSessionsCollection;
  theoryDrills: TheoryDrillsCollection;
  theorySessions: TheorySessionsCollection;
}

let storagePromise: Promise<AppStorage> | null = null;

function readLegacySettings() {
  try {
    const raw = window.localStorage.getItem('english-coach:settings:v1');
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { 's:app'?: { data?: Record<string, unknown> } };
    const data = parsed['s:app']?.data;
    if (!data) return null;

    const feedbackLanguage = data.feedbackLanguage === 'en' ? 'en-US' : 'ru-RU';
    const candidate = {
      ...createDefaultSettings(),
      ...data,
      id: 'app' as const,
      feedbackLanguage,
      model: '',
      lastVerifiedAt: null,
    };
    const result = AppSettingsSchema.safeParse(candidate);

    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

async function initStorage(): Promise<AppStorage> {
  const db = await createIndexedDB({
    name: 'english-coach',
    version: 3,
    stores: ['tests', 'attempts', 'card-sessions', 'theory-drills', 'theory-sessions'],
  });

  const settings = createSettingsCollection();
  const tests = createTestsCollection(db);
  const attempts = createAttemptsCollection(db);
  const cardSessions = createCardSessionsCollection(db);
  const theoryDrills = createTheoryDrillsCollection(db);
  const theorySessions = createTheorySessionsCollection(db);

  await Promise.all([
    settings.preload(),
    tests.preload(),
    attempts.preload(),
    cardSessions.preload(),
    theoryDrills.preload(),
    theorySessions.preload(),
  ]);

  if (!settings.get('app')) {
    const legacySettings = readLegacySettings();
    const insert = settings.insert(legacySettings ?? createDefaultSettings());
    await insert.when('settled');
  }

  window.localStorage.removeItem('english-coach:settings:v1');

  return { attempts, cardSessions, db, settings, tests, theoryDrills, theorySessions };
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

export type { AppSettings, Attempt, GeneratedTest };
