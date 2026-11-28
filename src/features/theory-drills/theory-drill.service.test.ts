import type { AiProviderConfig } from '@local/features/ai/ai.client';
import { AiServiceError } from '@local/features/ai/ai.errors';
import type { TheorySection } from '@local/features/theory/theory.sections';
import { getTopic } from '@local/features/topics/topics.registry';

import { describe, expect, it } from 'vitest';

import type { AiTheoryClozeTask, AiTheoryExplainTask, AiTheoryTransformTask } from './theory-drill.schema';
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

const explainTask: AiTheoryExplainTask = {
  type: 'explain',
  prompt: 'When do we use the present perfect?',
  keyPoints: ['past action', 'result now', 'for and since'],
};

describe('mapTheoryDrill', () => {
  it('maps a valid AI drill', () => {
    const drill = mapTheoryDrill({ tasks: [clozeTask, transformTask, explainTask] }, input);

    expect(drill.tasks).toHaveLength(3);
    expect(drill.id).toBe('present-perfect:ru-RU:ru-RU:form');
    expect(drill.tasks.map((task) => task.type)).toEqual(['cloze', 'transform', 'explain']);

    const cloze = drill.tasks[0];
    expect(cloze.type).toBe('cloze');
    if (cloze.type === 'cloze') {
      expect(cloze.options).toHaveLength(4);
      expect(cloze.options).toContain('has lost');
      expect(new Set(cloze.options).size).toBe(4);
    }
  });

  it('rejects a cloze without exactly one placeholder', () => {
    const invalid = {
      tasks: [{ ...clozeTask, sentence: 'She has lost her key.' }, transformTask, explainTask],
    };

    expect(() => mapTheoryDrill(invalid, input)).toThrow(AiServiceError);
    try {
      mapTheoryDrill(invalid, input);
    } catch (error) {
      expect(error).toBeInstanceOf(AiServiceError);
      expect((error as AiServiceError).code).toBe('invalid_output');
    }
  });

  it('rejects duplicate cloze options', () => {
    const invalid = {
      tasks: [{ ...clozeTask, distractors: ['has lost', 'lost', 'loses'] }, transformTask, explainTask],
    };

    expect(() => mapTheoryDrill(invalid, input)).toThrow(AiServiceError);
  });

  it('rejects a drill without an explain task', () => {
    const invalid = {
      tasks: [clozeTask, transformTask, clozeTask],
    };

    expect(() => mapTheoryDrill(invalid, input)).toThrow(AiServiceError);
  });
});
