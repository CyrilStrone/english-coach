import type { AiProviderConfig } from '@local/features/ai/ai.client';
import { AiServiceError } from '@local/features/ai/ai.errors';
import type { TheorySection } from '@local/features/theory/theory.sections';
import { getTopic } from '@local/features/topics/topics.registry';

import { describe, expect, it } from 'vitest';

import type { AiTheoryClozeTask, AiTheoryRuleTask, AiTheoryTransformTask } from './theory-drill.schema';
import { mapTheoryDrill } from './theory-drill.service';

const topic = getTopic('present-perfect');
if (!topic) throw new Error('present-perfect topic is missing');

const section: TheorySection = {
  hash: 'hash',
  id: 'form',
  order: 0,
  text: '## Form\n\nUse have/has + V3.',
  title: 'Form',
};

const config: AiProviderConfig = {
  baseUrl: 'http://localhost:11434/v1',
  model: 'test-model',
  maxOutputTokens: 1024,
  providerLabel: 'Ollama',
  supportsStructuredOutputs: true,
  temperature: 0.7,
};

const input = { config, feedbackLanguage: 'ru-RU' as const, language: 'ru-RU' as const, section, topic };

const clozeTask: AiTheoryClozeTask = {
  type: 'cloze',
  sentence: 'She {{blank}} her key.',
  answer: 'has lost',
  distractors: ['have lost', 'lost', 'loses'],
  explanation: 'He/she/it uses has.',
};

const transformTask: AiTheoryTransformTask = {
  type: 'transform',
  source: 'I finished my work.',
  instruction: 'Rewrite in the present perfect.',
  answers: ['I have finished my work.', "I've finished my work."],
  explanation: 'have + V3.',
};

const ruleTask: AiTheoryRuleTask = {
  type: 'rule',
  instruction: 'Complete the rule.',
  sentences: ['he / she / it + {{b1}}', 'I / you / we / they + {{b2}}'],
  blanks: [
    { id: 'b1', answer: 'has + V3' },
    { id: 'b2', answer: 'have + V3' },
  ],
  options: ['has + V3', 'have + V3', 'had + V3', 'will + V3'],
  explanation: 'Use has for third person singular.',
};

describe('mapTheoryDrill', () => {
  it('maps a valid drill with a rule task', () => {
    const drill = mapTheoryDrill({ tasks: [clozeTask, transformTask, ruleTask] }, input);

    expect(drill.tasks).toHaveLength(3);
    expect(drill.id).toBe('present-perfect:ru-RU:ru-RU:form');
    expect(drill.tasks.map((task) => task.type)).toEqual(['cloze', 'transform', 'rule']);

    const cloze = drill.tasks[0];
    expect(cloze.type).toBe('cloze');
    if (cloze.type === 'cloze') {
      expect(cloze.options).toHaveLength(4);
      expect(cloze.options).toContain('has lost');
      expect(new Set(cloze.options).size).toBe(4);
    }

    const rule = drill.tasks[2];
    expect(rule.type).toBe('rule');
    if (rule.type === 'rule') {
      expect(rule.blanks).toHaveLength(2);
      expect(rule.options).toHaveLength(4);
      expect(rule.sentences[0].text).toContain('{{b1}}');
    }
  });

  it('keeps the number of tasks chosen by the model', () => {
    const drill = mapTheoryDrill({ tasks: [clozeTask, transformTask, ruleTask, clozeTask] }, input);

    expect(drill.tasks).toHaveLength(4);
    expect(drill.tasks.map((task) => task.id)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('rejects a drill without a rule task', () => {
    expect(() => mapTheoryDrill({ tasks: [clozeTask, transformTask, clozeTask] }, input)).toThrow(AiServiceError);
  });

  it('rejects a rule task with a placeholder mismatch', () => {
    const invalid = {
      tasks: [
        { ...ruleTask, sentences: ['he / she / it + {{b1}}', 'I / you / we / they + {{b3}}'] },
        clozeTask,
        transformTask,
      ],
    };

    expect(() => mapTheoryDrill(invalid, input)).toThrow(AiServiceError);
  });

  it('rejects duplicate cloze options', () => {
    const invalid = {
      tasks: [{ ...clozeTask, distractors: ['has lost', 'lost', 'loses'] }, transformTask, ruleTask],
    };

    expect(() => mapTheoryDrill(invalid, input)).toThrow(AiServiceError);
  });

  it('rejects a cloze whose options are all frequency adverbs', () => {
    const ambiguous = {
      tasks: [
        {
          type: 'cloze' as const,
          sentence: 'She {{blank}} walks to work.',
          answer: 'usually',
          distractors: ['sometimes', 'never', 'always'],
          explanation: 'test',
        },
        transformTask,
        ruleTask,
      ],
    };

    expect(() => mapTheoryDrill(ambiguous, input)).toThrow(AiServiceError);
  });

  it('rejects a cloze without exactly one placeholder', () => {
    const invalid = {
      tasks: [{ ...clozeTask, sentence: 'She has lost her key.' }, transformTask, ruleTask],
    };

    expect(() => mapTheoryDrill(invalid, input)).toThrow(AiServiceError);
  });
});
