import { describe, expect, it } from 'vitest';

import { formatDuration } from './utils';

describe('formatDuration', () => {
  it('formats minutes and seconds in English', () => {
    expect(formatDuration(65)).toBe('1m 05s');
    expect(formatDuration(9)).toBe('9s');
  });

  it('formats minutes and seconds in Russian', () => {
    expect(formatDuration(65, 'ru-RU')).toBe('1 мин 05 с');
    expect(formatDuration(9, 'ru-RU')).toBe('9 с');
  });

  it('never shows a negative duration', () => {
    expect(formatDuration(-5)).toBe('0s');
  });
});
