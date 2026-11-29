import type { TheorySection } from '@local/features/theory/theory.sections';
import { getTopic } from '@local/features/topics/topics.registry';

import { describe, expect, it } from 'vitest';

import { buildTheoryDrillPrompt } from './theory-drill.prompts';

const topic = getTopic('adverbs-of-frequency');
if (!topic) throw new Error('adverbs-of-frequency topic is missing');

const section: TheorySection = {
  hash: 'hash',
  id: 'position',
  order: 0,
  text: '## Word order\n\nPut the adverb before the main verb.',
  title: 'Word order',
};

describe('buildTheoryDrillPrompt', () => {
  it('includes topic notes and forbids ambiguous cloze options', () => {
    const { prompt } = buildTheoryDrillPrompt({
      feedbackLanguage: 'ru-RU',
      recommendedTaskCount: 4,
      section,
      topic,
    });

    expect(prompt).toContain('Do not create blanks where two adverbs are equally correct.');
    expect(prompt).toContain('Do not offer several options that are all grammatical and natural');
    expect(prompt).toContain('use a "transform" or "rule" task instead of an ambiguous cloze');
  });
});
