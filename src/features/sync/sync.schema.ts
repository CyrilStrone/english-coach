import { PRIMARY_COLORS } from '@local/features/appearance/appearance.presets';
import { DEFAULT_APPEARANCE } from '@local/features/appearance/appearance.storage';
import { InstalledPackSchema, InstalledTestSetSchema, PackAttemptSchema } from '@local/features/packs/packs.schema';
import { PracticeSessionSchema } from '@local/features/practice/practice.schema';
import { AppSettingsSchema } from '@local/features/settings/settings.schema';

import { z } from 'zod';

export const SYNC_SCHEMA_VERSION = 4;

export const SyncAppearanceSchema = z.object({
  primary: z.enum(PRIMARY_COLORS).default(DEFAULT_APPEARANCE.primary),
  theme: z.enum(['light', 'dark', 'system']).default(DEFAULT_APPEARANCE.theme),
});

export const SyncDataSchema = z.object({
  settings: AppSettingsSchema,
  appearance: SyncAppearanceSchema.default(DEFAULT_APPEARANCE),
  packs: z.array(InstalledPackSchema).default([]),
  packTestSets: z.array(InstalledTestSetSchema).default([]),
  packAttempts: z.array(PackAttemptSchema).default([]),
  practiceSessions: z.array(PracticeSessionSchema).default([]),
});

export const SyncFileSchema = z.object({
  schemaVersion: z.literal(SYNC_SCHEMA_VERSION),
  deviceId: z.string().min(1),
  generatedAt: z.string(),
  data: SyncDataSchema,
});

/**
 * Version 4 added generated practice sessions; older files still read with an
 * empty practice list. Version 2 only lacked the appearance block.
 */
const SyncFileV3Schema = z.object({
  schemaVersion: z.literal(3),
  deviceId: z.string().min(1),
  generatedAt: z.string(),
  data: SyncDataSchema,
});

const SyncFileV2Schema = z.object({
  schemaVersion: z.literal(2),
  deviceId: z.string().min(1),
  generatedAt: z.string(),
  data: SyncDataSchema,
});

export const ReadableSyncFileSchema = z
  .union([SyncFileSchema, SyncFileV3Schema, SyncFileV2Schema])
  .transform((file): SyncFile => ({ ...file, schemaVersion: SYNC_SCHEMA_VERSION }));

export const SyncConfigSchema = z.object({
  repo: z.string().min(3),
  branch: z.string().min(1),
  path: z.string().min(1),
  token: z.string().min(1),
});

export const SyncPreferencesSchema = z.object({
  autoOnLaunch: z.boolean().default(false),
  autoOnEvent: z.boolean().default(false),
  notifications: z.boolean().default(false),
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
