import type { SyncData } from './sync.schema';

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function byId<T extends { id: string }>(rows: T[]) {
  return [...rows].sort((a, b) => a.id.localeCompare(b.id));
}

export function hashSyncData(data: SyncData) {
  const canonical: SyncData = {
    settings: data.settings,
    appearance: data.appearance,
    packs: byId(data.packs),
    packTestSets: [...data.packTestSets].sort((a, b) => a.key.localeCompare(b.key)),
    packAttempts: byId(data.packAttempts),
    practiceSessions: byId(data.practiceSessions),
  };

  let hash = 5381;
  const input = stableStringify(canonical);
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 33) ^ input.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
}

export function isSyncDataEmpty(data: SyncData) {
  return (
    data.packs.length === 0 &&
    data.packTestSets.length === 0 &&
    data.packAttempts.length === 0 &&
    data.practiceSessions.length === 0
  );
}

export type SyncAction = 'none' | 'push' | 'pull' | 'conflict';

export function decideSyncAction(input: {
  localHash: string;
  remoteHash: string;
  lastLocalHash?: string;
  lastRemoteHash?: string;
  localHasProgress: boolean;
  remoteHasProgress: boolean;
}): SyncAction {
  if (input.localHash === input.remoteHash) return 'none';

  if (!input.lastLocalHash || !input.lastRemoteHash) {
    if (input.localHasProgress && input.remoteHasProgress) return 'conflict';
    if (input.localHasProgress) return 'push';
    return 'pull';
  }

  const localChanged = input.localHash !== input.lastLocalHash;
  const remoteChanged = input.remoteHash !== input.lastRemoteHash;

  if (localChanged && remoteChanged) return 'conflict';
  if (localChanged) return 'push';
  if (remoteChanged) return 'pull';
  return 'none';
}

export function encodeBase64(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64(value: string) {
  const binary = atob(value.replace(/\s+/g, ''));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
