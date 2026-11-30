import type { PrimaryColor } from '@local/features/appearance/appearance.presets';

import type { PropsWithChildren } from 'react';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeContextValue {
  primary: PrimaryColor;
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  setPrimary: (primary: PrimaryColor) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export type ThemeProviderProps = PropsWithChildren;
