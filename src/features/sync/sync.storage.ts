import {
  type SyncConfig,
  SyncConfigSchema,
  type SyncPreferences,
  SyncPreferencesSchema,
  type SyncState,
  SyncStateSchema,
} from './sync.schema';

const CONFIG_KEY = 'openstudia:git-sync:v1';
const PREFERENCES_KEY = 'openstudia:git-sync-preferences:v1';
const STATE_KEY = 'openstudia:git-sync-state:v1';
const DEVICE_KEY = 'openstudia:device-id';

/** Keys used before the app was renamed; read once so existing setups keep working. */
const LEGACY_CONFIG_KEY = 'english-coach:git-sync:v1';
const LEGACY_PREFERENCES_KEY = 'english-coach:git-sync-preferences:v1';
const LEGACY_STATE_KEY = 'english-coach:git-sync-state:v1';

function readStored(key: string, legacyKey: string) {
  return window.localStorage.getItem(key) ?? window.localStorage.getItem(legacyKey);
}

const DEFAULT_CONFIG: SyncConfig = {
  repo: '',
  branch: 'main',
  path: 'openstudia-data.json',
  token: '',
};

const DEFAULT_PREFERENCES: SyncPreferences = {
  autoOnLaunch: false,
  autoOnEvent: false,
  notifications: false,
};

export function readSyncConfig(): SyncConfig {
  try {
    const raw = readStored(CONFIG_KEY, LEGACY_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = SyncConfigSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...parsed.data };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function writeSyncConfig(config: SyncConfig) {
  window.localStorage.setItem(CONFIG_KEY, JSON.stringify(SyncConfigSchema.parse(config)));
}

export function isSyncConfigValid(config: SyncConfig) {
  return Boolean(config.repo.includes('/') && config.branch.trim() && config.path.trim() && config.token.trim());
}

export function readSyncPreferences(): SyncPreferences {
  try {
    const raw = readStored(PREFERENCES_KEY, LEGACY_PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = SyncPreferencesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...parsed.data };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writeSyncPreferences(preferences: SyncPreferences) {
  window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(SyncPreferencesSchema.parse(preferences)));
}

export function readSyncState(): SyncState | null {
  try {
    const raw = readStored(STATE_KEY, LEGACY_STATE_KEY);
    if (!raw) return null;
    const parsed = SyncStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeSyncState(state: SyncState) {
  window.localStorage.setItem(STATE_KEY, JSON.stringify(SyncStateSchema.parse(state)));
}

export function getDeviceId() {
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing) return existing;

  const id = crypto.randomUUID();
  window.localStorage.setItem(DEVICE_KEY, id);
  return id;
}
