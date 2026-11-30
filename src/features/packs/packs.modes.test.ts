import { describe, expect, it } from 'vitest';

import { CARD_TASK_TYPES, resolveModeSettings } from './packs.modes';
import type { TestTaskType } from './packs.schema';

const ALL_TYPES: TestTaskType[] = [
  'single-choice',
  'multiple-choice',
  'short-answer',
  'cloze',
  'spot-error',
  'open-response',
];

function pack(taskTypes: TestTaskType[] = ALL_TYPES, modeSettings?: Record<string, unknown>) {
  return {
    config: {
      generation: { enabled: true, instructions: '', taskTypes },
      modeSettings,
    },
  };
}

describe('resolveModeSettings', () => {
  it('uses a full test by default', () => {
    expect(resolveModeSettings(pack(), undefined, 'test')).toEqual({
      taskCount: 5,
      taskTypes: ALL_TYPES,
    });
  });

  it('keeps card decks to inserting words and finding errors', () => {
    const settings = resolveModeSettings(pack(), undefined, 'cards');

    expect(settings.taskCount).toBe(10);
    expect(settings.taskTypes).toEqual(CARD_TASK_TYPES);
    expect(settings.taskTypes).not.toContain('open-response');
  });

  it('uses four tasks per theory section', () => {
    expect(resolveModeSettings(pack(), undefined, 'theory-review').taskCount).toBe(4);
  });

  it('prefers entry settings over pack settings', () => {
    const settings = resolveModeSettings(
      pack(ALL_TYPES, { cards: { taskCount: 8, taskTypes: ['cloze'] } }),
      { modeSettings: { cards: { taskCount: 6, taskTypes: ['spot-error'] } } },
      'cards',
    );

    expect(settings).toEqual({ taskCount: 6, taskTypes: ['spot-error'] });
  });

  it('clips configured types to the pack allow list', () => {
    const settings = resolveModeSettings(
      pack(['cloze', 'single-choice']),
      { modeSettings: { test: { taskTypes: ['cloze', 'open-response'] } } },
      'test',
    );

    expect(settings.taskTypes).toEqual(['cloze']);
  });

  it('never puts open responses into card decks even when configured', () => {
    const settings = resolveModeSettings(
      pack(),
      { modeSettings: { cards: { taskTypes: ['cloze', 'open-response'] } } },
      'cards',
    );

    expect(settings.taskTypes).toEqual(['cloze']);
  });

  it('falls back to the allow list when a clipped list is empty', () => {
    const settings = resolveModeSettings(
      pack(['cloze']),
      { modeSettings: { test: { taskTypes: ['open-response'] } } },
      'test',
    );

    expect(settings.taskTypes).toEqual(['cloze']);
  });
});
