import { createDefaultSettings } from '@local/features/settings/settings.schema';

import { describe, expect, it } from 'vitest';

import type { SyncData } from './sync.schema';
import { decideSyncAction, decodeBase64, encodeBase64, hashSyncData, isSyncDataEmpty } from './sync.utils';

function emptyData(now = '2026-01-01T00:00:00.000Z'): SyncData {
  return {
    settings: createDefaultSettings(now),
    tests: [],
    attempts: [],
    cardSessions: [],
    theoryDrills: [],
    theorySessions: [],
  };
}

describe('sync utils', () => {
  it('detects an empty progress payload', () => {
    expect(isSyncDataEmpty(emptyData())).toBe(true);
  });

  it('hashes the data stably', () => {
    const first = emptyData();
    const second = emptyData();

    expect(hashSyncData(first)).toBe(hashSyncData(second));
    expect(hashSyncData(first)).toHaveLength(hashSyncData(second).length);
  });

  it('round-trips UTF-8 through base64', () => {
    const value = 'Привет, English Coach!';
    expect(decodeBase64(encodeBase64(value))).toBe(value);
  });

  it('returns none for equal hashes', () => {
    expect(
      decideSyncAction({
        localHash: 'same',
        remoteHash: 'same',
        localHasProgress: true,
        remoteHasProgress: true,
      }),
    ).toBe('none');
  });

  it('asks for a choice when both sides already have progress', () => {
    expect(
      decideSyncAction({
        localHash: 'local',
        remoteHash: 'remote',
        localHasProgress: true,
        remoteHasProgress: true,
      }),
    ).toBe('conflict');
  });

  it('pushes or pulls on the first sync when only one side has progress', () => {
    expect(
      decideSyncAction({
        localHash: 'local',
        remoteHash: 'remote',
        localHasProgress: true,
        remoteHasProgress: false,
      }),
    ).toBe('push');
    expect(
      decideSyncAction({
        localHash: 'local',
        remoteHash: 'remote',
        localHasProgress: false,
        remoteHasProgress: true,
      }),
    ).toBe('pull');
  });

  it('detects which side changed since the last sync', () => {
    expect(
      decideSyncAction({
        localHash: 'new-local',
        remoteHash: 'remote',
        lastLocalHash: 'old-local',
        lastRemoteHash: 'remote',
        localHasProgress: true,
        remoteHasProgress: true,
      }),
    ).toBe('push');
    expect(
      decideSyncAction({
        localHash: 'local',
        remoteHash: 'new-remote',
        lastLocalHash: 'local',
        lastRemoteHash: 'old-remote',
        localHasProgress: true,
        remoteHasProgress: true,
      }),
    ).toBe('pull');
    expect(
      decideSyncAction({
        localHash: 'new-local',
        remoteHash: 'new-remote',
        lastLocalHash: 'old-local',
        lastRemoteHash: 'old-remote',
        localHasProgress: true,
        remoteHasProgress: true,
      }),
    ).toBe('conflict');
  });
});
