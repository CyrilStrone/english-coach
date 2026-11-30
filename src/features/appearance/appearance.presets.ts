export const PRIMARY_COLORS = ['teal', 'blue', 'violet', 'rose', 'amber', 'emerald'] as const;

export type PrimaryColor = (typeof PRIMARY_COLORS)[number];

export interface PrimaryPreset {
  id: PrimaryColor;
  /** Primary color in the light theme. */
  swatch: string;
  /** Primary color in the dark theme. */
  swatchDark: string;
}

export const PRIMARY_PRESETS: PrimaryPreset[] = [
  { id: 'teal', swatch: '#0f766e', swatchDark: '#2dd4bf' },
  { id: 'blue', swatch: '#1d4ed8', swatchDark: '#60a5fa' },
  { id: 'violet', swatch: '#6d28d9', swatchDark: '#a78bfa' },
  { id: 'rose', swatch: '#be123c', swatchDark: '#fb7185' },
  { id: 'amber', swatch: '#b45309', swatchDark: '#fbbf24' },
  { id: 'emerald', swatch: '#047857', swatchDark: '#34d399' },
];

export function isPrimaryColor(value: string | null | undefined): value is PrimaryColor {
  return typeof value === 'string' && (PRIMARY_COLORS as readonly string[]).includes(value);
}
