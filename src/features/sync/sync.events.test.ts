import { describe, expect, it } from 'vitest';

import { isSyncWorthyChange } from './sync.events';

describe('sync events', () => {
  it('syncs when a test is generated or completed', () => {
    expect(isSyncWorthyChange('tests', { type: 'insert', value: { status: 'ready' } })).toBe(true);
    expect(isSyncWorthyChange('tests', { type: 'insert', value: { status: 'completed' } })).toBe(false);
    expect(
      isSyncWorthyChange('tests', {
        type: 'update',
        value: { status: 'completed' },
        previousValue: { status: 'in_progress' },
      }),
    ).toBe(true);
    expect(
      isSyncWorthyChange('tests', {
        type: 'update',
        value: { status: 'in_progress' },
        previousValue: { status: 'ready' },
      }),
    ).toBe(false);
  });

  it('syncs when an attempt is saved', () => {
    expect(isSyncWorthyChange('attempts', { type: 'insert' })).toBe(true);
    expect(isSyncWorthyChange('attempts', { type: 'update' })).toBe(false);
  });

  it('syncs a deck or theory run on start, finish, and exit', () => {
    expect(isSyncWorthyChange('cardSessions', { type: 'insert', value: { status: 'created' } })).toBe(true);
    expect(
      isSyncWorthyChange('cardSessions', {
        type: 'update',
        value: { status: 'completed' },
        previousValue: { status: 'incomplete' },
      }),
    ).toBe(true);
    expect(
      isSyncWorthyChange('theorySessions', {
        type: 'update',
        value: { status: 'incomplete' },
        previousValue: { status: 'created' },
      }),
    ).toBe(true);
  });

  it('ignores answer progress inside a run', () => {
    expect(
      isSyncWorthyChange('cardSessions', {
        type: 'update',
        value: { status: 'incomplete' },
        previousValue: { status: 'incomplete' },
      }),
    ).toBe(false);
  });

  it('syncs generated theory drills but never deletes', () => {
    expect(isSyncWorthyChange('theoryDrills', { type: 'insert' })).toBe(true);
    expect(isSyncWorthyChange('cardSessions', { type: 'delete' })).toBe(false);
    expect(isSyncWorthyChange('attempts', { type: 'delete' })).toBe(false);
  });
});
