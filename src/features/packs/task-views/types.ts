import type { TestTask } from '@local/features/packs/packs.schema';

export type AnswerValue = string | string[] | Record<string, string>;

export interface BaseTaskViewProps {
  answer: AnswerValue | undefined;
  disabled: boolean;
  large?: boolean;
  onChange: (value: AnswerValue) => void;
  onEnter?: () => void;
  showResult: boolean;
  /** Number-key shortcuts for choice options; off when several tasks share the screen. */
  shortcuts?: boolean;
}

export type ChoiceTask = Extract<TestTask, { type: 'single-choice' | 'multiple-choice' }>;
export type ClozeTask = Extract<TestTask, { type: 'cloze' }>;
export type SpotErrorTask = Extract<TestTask, { type: 'spot-error' }>;
export type WordOrderTask = Extract<TestTask, { type: 'word-order' }>;
export type ShortAnswerTask = Extract<TestTask, { type: 'short-answer' }>;
export type CodeTask = Extract<TestTask, { type: 'code-line' | 'code-block' }>;
export type OpenResponseTask = Extract<TestTask, { type: 'open-response' }>;
