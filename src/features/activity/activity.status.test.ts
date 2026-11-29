import { describe, expect, it } from 'vitest';

import { fromSessionStatus, fromTestStatus } from './activity.status';

describe('activity.status', () => {
  it('maps test statuses to the shared lifecycle', () => {
    expect(fromTestStatus('ready')).toBe('not_started');
    expect(fromTestStatus('in_progress')).toBe('in_progress');
    expect(fromTestStatus('completed')).toBe('completed');
  });

  it('maps card and theory session statuses to the shared lifecycle', () => {
    expect(fromSessionStatus('created')).toBe('not_started');
    expect(fromSessionStatus('incomplete')).toBe('in_progress');
    expect(fromSessionStatus('completed')).toBe('completed');
  });
});
