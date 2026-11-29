import { CardSessionSchema } from '@local/features/cards/cards.schema';
import { AppSettingsSchema } from '@local/features/settings/settings.schema';
import { AttemptSchema, GeneratedTestSchema } from '@local/features/tests/test.schema';
import { TheoryDrillSchema, TheorySessionSchema } from '@local/features/theory-drills/theory-drill.schema';

import { z } from 'zod';

export const SYNC_SCHEMA_VERSION = 1;

export const SyncDataSchema = z.object({
  settings: AppSettingsSchema,
  tests: z.array(GeneratedTestSchema).default([]),
  attempts: z.array(AttemptSchema).default([]),
  cardSessions: z.array(CardSessionSchema).default([]),
  theoryDrills: z.array(TheoryDrillSchema).default([]),
  theorySessions: z.array(TheorySessionSchema).default([]),
});

export const SyncFileSchema = z.object({
  schemaVersion: z.literal(SYNC_SCHEMA_VERSION),
  deviceId: z.string().min(1),
  generatedAt: z.string(),
  data: SyncDataSchema,
});

export const SyncConfigSchema = z.object({
  repo: z.string().min(3),
  branch: z.string().min(1),
  path: z.string().min(1),
  token: z.string().min(1),
});

export const SyncPreferencesSchema = z.object({
  autoOnLaunch: z.boolean().default(false),
  autoOnEvent: z.boolean().default(false),
});

export const SyncStateSchema = z.object({
  lastLocalHash: z.string(),
  lastRemoteHash: z.string(),
  sha: z.string(),
  syncedAt: z.string(),
});

export type SyncData = z.infer<typeof SyncDataSchema>;
export type SyncFile = z.infer<typeof SyncFileSchema>;
export type SyncConfig = z.infer<typeof SyncConfigSchema>;
export type SyncPreferences = z.infer<typeof SyncPreferencesSchema>;
export type SyncState = z.infer<typeof SyncStateSchema>;
