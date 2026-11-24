import type { TopicConfig } from '@local/features/topics/topics.schema';

import { describe, expect, it } from 'vitest';

import { buildGenerationPrompt, type GenerationSettings } from './ai.prompts';

const topic: TopicConfig = {
  id: 'present-simple',
  version: 1,
  level: 'A1',
  title: { 'ru-RU': 'Present Simple', 'en-US': 'Present Simple' },
  description: { 'ru-RU': 'Описание', 'en-US': 'Description' },
  rules: [
    {
      id: 'present-simple-forms',
      name: 'present simple',
      summary: 'Base verb and third-person forms.',
      keyPoints: ['V1', 'V-s'],
      examples: ['I go.', 'She goes.'],
    },
  ],
  generation: {
    writing: { tasks: 3, minWordsPerTask: 20 },
    cloze: { exercises: 4, blanksPerExercise: 2, distractorsPerExercise: 2 },
  },
  answerBank: ['go', 'goes'],
  promptNotes: [],
};

function settings(overrides: Partial<GenerationSettings>): GenerationSettings {
  return {
    level: 'A1',
    writingTasks: 2,
    clozeExercises: 2,
    blanksPerExercise: 2,
    distractorsPerExercise: 2,
    ...overrides,
  };
}

describe('generation prompt', () => {
  it('asks for an empty writing array when writing tasks are disabled', () => {
    const prompt = buildGenerationPrompt(topic, settings({ writingTasks: 0 })).prompt;

    expect(prompt).toContain('Return an empty array for writingTasks.');
    expect(prompt).not.toContain('Generate exactly 0 writing tasks');
    expect(prompt).toContain('Generate exactly 2 cloze exercises.');
  });

  it('asks for an empty cloze array when cloze exercises are disabled', () => {
    const prompt = buildGenerationPrompt(topic, settings({ clozeExercises: 0 })).prompt;

    expect(prompt).toContain('Return an empty array for clozeExercises.');
    expect(prompt).not.toContain('Generate exactly 0 cloze exercises');
    expect(prompt).toContain('Generate exactly 2 writing tasks.');
    expect(prompt).not.toContain('Allowed correct answers for cloze blanks');
  });

  it('keeps both sections when both types are enabled', () => {
    const prompt = buildGenerationPrompt(topic, settings({})).prompt;

    expect(prompt).toContain('Generate exactly 2 writing tasks.');
    expect(prompt).toContain('Generate exactly 2 cloze exercises.');
  });
});
