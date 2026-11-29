import { type SyncConfig, SyncConfigSchema, type SyncState, SyncStateSchema } from './sync.schema';

const CONFIG_KEY = 'english-coach:git-sync:v1';
const STATE_KEY = 'english-coach:git-sync-state:v1';
const DEVICE_KEY = 'english-coach:device-id';

const DEFAULT_CONFIG: SyncConfig = {
  repo: '',
  branch: 'main',
  path: 'english-coach-data.json',
  token: '',
};

export function readSyncConfig(): SyncConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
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

export function readSyncState(): SyncState | null {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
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
