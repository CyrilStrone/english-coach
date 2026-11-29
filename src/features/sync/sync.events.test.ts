import { describe, expect, it } from 'vitest';

import { isSyncWorthyChange } from './sync.events';

describe('sync events', () => {
  it('syncs installed packs and their tests', () => {
    expect(isSyncWorthyChange('packs', { type: 'insert' })).toBe(true);
    expect(isSyncWorthyChange('packs', { type: 'update' })).toBe(true);
    expect(isSyncWorthyChange('packTestSets', { type: 'insert' })).toBe(true);
    expect(isSyncWorthyChange('packTestSets', { type: 'update' })).toBe(true);
  });

  it('syncs finished attempts but not their edits', () => {
    expect(isSyncWorthyChange('packAttempts', { type: 'insert' })).toBe(true);
    expect(isSyncWorthyChange('packAttempts', { type: 'update' })).toBe(false);
  });

  it('never syncs deletes', () => {
    expect(isSyncWorthyChange('packs', { type: 'delete' })).toBe(false);
    expect(isSyncWorthyChange('packTestSets', { type: 'delete' })).toBe(false);
    expect(isSyncWorthyChange('packAttempts', { type: 'delete' })).toBe(false);
  });
});
