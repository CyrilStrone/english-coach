import { createDefaultSettings } from '@local/features/settings/settings.schema';

import { describe, expect, it } from 'vitest';

import { ReadableSyncFileSchema, SYNC_SCHEMA_VERSION } from './sync.schema';

describe('readable sync files', () => {
  it('migrates a v2 snapshot by filling the appearance block', () => {
    const file = ReadableSyncFileSchema.parse({
      schemaVersion: 2,
      deviceId: 'device',
      generatedAt: '2026-01-01T00:00:00.000Z',
      data: {
        settings: createDefaultSettings(),
        packs: [],
        packTestSets: [],
        packAttempts: [],
      },
    });

    expect(file.schemaVersion).toBe(SYNC_SCHEMA_VERSION);
    expect(file.data.appearance).toEqual({ primary: 'teal', theme: 'system' });
  });

  it('rejects snapshots from the old data model', () => {
    const result = ReadableSyncFileSchema.safeParse({
      schemaVersion: 1,
      deviceId: 'device',
      generatedAt: '2026-01-01T00:00:00.000Z',
      data: {
        settings: createDefaultSettings(),
        tests: [],
        attempts: [],
      },
    });

    expect(result.success).toBe(false);
  });
});
