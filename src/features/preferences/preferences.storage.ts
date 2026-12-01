import { z } from 'zod';

const PREFERENCES_KEY = 'openstudia:ui-preferences:v1';

export const UiPreferencesSchema = z.object({
  /** Full-screen loader while AI builds a test set; off by default. */
  generationOverlay: z.boolean().default(false),
});

export type UiPreferences = z.infer<typeof UiPreferencesSchema>;

const DEFAULT_PREFERENCES: UiPreferences = {
  generationOverlay: false,
};

export function readUiPreferences(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = UiPreferencesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...parsed.data };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writeUiPreferences(patch: Partial<UiPreferences>): UiPreferences {
  const next = { ...readUiPreferences(), ...patch };
  window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(UiPreferencesSchema.parse(next)));
  return next;
}
