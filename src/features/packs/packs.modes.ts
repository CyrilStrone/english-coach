import type { InstalledPack, PackSection, TestMode, TestTaskType } from './packs.schema';

export const ALL_TASK_TYPES: TestTaskType[] = [
  'single-choice',
  'multiple-choice',
  'short-answer',
  'cloze',
  'spot-error',
  'open-response',
  'word-order',
  'code-line',
  'code-block',
];

/** Card decks use the two quick task types that suit one-card-at-a-time review. */
export const CARD_TASK_TYPES: TestTaskType[] = ['cloze', 'spot-error'];

export const DEFAULT_MODE_COUNTS: Record<TestMode, number> = {
  test: 5,
  cards: 10,
  'theory-review': 4,
};

export interface ResolvedModeSettings {
  taskCount: number;
  taskTypes: TestTaskType[];
}

type ModeSettingsPack = {
  config: Pick<InstalledPack['config'], 'generation' | 'modeSettings'>;
};

type ModeSettingsSection = Pick<PackSection, 'modeSettings'>;

/**
 * Entry-level overrides win over pack-level settings, and both are clipped to
 * the task types the pack generation allows.
 */
export function resolveModeSettings(
  pack: ModeSettingsPack | null | undefined,
  section: ModeSettingsSection | undefined,
  mode: TestMode,
): ResolvedModeSettings {
  const allowed = pack?.config.generation.taskTypes ?? ALL_TASK_TYPES;
  const modeAllowed = mode === 'cards' ? CARD_TASK_TYPES : ALL_TASK_TYPES;
  const packMode = pack?.config.modeSettings?.[mode];
  const entryMode = section?.modeSettings?.[mode];
  const fallbackTypes = mode === 'cards' ? CARD_TASK_TYPES.filter((type) => allowed.includes(type)) : allowed;
  const configured = entryMode?.taskTypes ?? packMode?.taskTypes;
  const taskTypes = (configured ?? fallbackTypes).filter(
    (type) => allowed.includes(type) && modeAllowed.includes(type),
  );

  return {
    taskCount: entryMode?.taskCount ?? packMode?.taskCount ?? DEFAULT_MODE_COUNTS[mode],
    taskTypes: taskTypes.length > 0 ? taskTypes : fallbackTypes.length > 0 ? fallbackTypes : allowed,
  };
}
