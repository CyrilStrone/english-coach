import type { PrimaryColor } from '@local/features/appearance/appearance.presets';
import {
  readStoredPrimary,
  readStoredTheme,
  writeStoredPrimary,
  writeStoredTheme,
} from '@local/features/appearance/appearance.storage';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { type ResolvedTheme, type Theme, type ThemeContextValue, type ThemeProviderProps } from './context.types';

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readTheme(): Theme {
  return readStoredTheme();
}

function readPrimary(): PrimaryColor {
  return readStoredPrimary();
}

export function ProviderTheme(props: ThemeProviderProps) {
  const [primary, setPrimaryState] = useState(readPrimary);
  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  const resolvedTheme = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(media.matches ? 'dark' : 'light');

    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    const root = document.documentElement;
    if (primary === 'teal') delete root.dataset.primary;
    else root.dataset.primary = primary;
  }, [primary]);

  const setPrimary = useCallback((next: PrimaryColor) => {
    setPrimaryState(next);
    writeStoredPrimary(next);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    writeStoredTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  const value = useMemo(
    () => ({ primary, theme, resolvedTheme, systemTheme, setPrimary, setTheme, toggleTheme }),
    [primary, resolvedTheme, setPrimary, setTheme, systemTheme, theme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ProviderTheme');
  return context;
}
