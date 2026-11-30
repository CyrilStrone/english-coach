import { isPrimaryColor, type PrimaryColor } from './appearance.presets';

const THEME_KEY = 'openstudia:theme';
const PRIMARY_KEY = 'openstudia:primary';

export type AppearanceTheme = 'light' | 'dark' | 'system';

export interface StoredAppearance {
  primary: PrimaryColor;
  theme: AppearanceTheme;
}

export const DEFAULT_APPEARANCE: StoredAppearance = { primary: 'teal', theme: 'system' };

export function readStoredTheme(): AppearanceTheme {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE.theme;
  const saved = window.localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : DEFAULT_APPEARANCE.theme;
}

export function readStoredPrimary(): PrimaryColor {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE.primary;
  const saved = window.localStorage.getItem(PRIMARY_KEY);
  return isPrimaryColor(saved) ? saved : DEFAULT_APPEARANCE.primary;
}

export function readStoredAppearance(): StoredAppearance {
  return { primary: readStoredPrimary(), theme: readStoredTheme() };
}

export function writeStoredPrimary(primary: PrimaryColor) {
  window.localStorage.setItem(PRIMARY_KEY, primary);
}

export function writeStoredTheme(theme: AppearanceTheme) {
  window.localStorage.setItem(THEME_KEY, theme);
}

export function writeStoredAppearance(appearance: StoredAppearance) {
  writeStoredPrimary(appearance.primary);
  writeStoredTheme(appearance.theme);
}
