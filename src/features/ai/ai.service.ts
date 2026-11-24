import type { AppSettings } from '@local/features/settings/settings.schema';
import type { GeneratedTest } from '@local/features/tests/test.schema';
import type { TopicConfig } from '@local/features/topics/topics.schema';

import { type AiProviderConfig, callStructured } from './ai.client';
import { AiServiceError } from './ai.errors';
import {
  buildEvaluationPrompt,
  buildGenerationPrompt,
  type GenerationSettings,
  TEST_PROMPT_VERSION,
} from './ai.prompts';
import { type AiEvaluation, AiEvaluationSchema, type AiGeneratedTest, AiGeneratedTestSchema } from './ai.schema';

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeStructure(value: string) {
  return normalize(value).replace(/\s*\/\s*/g, '/');
}

function placeholders(text: string) {
  return [...text.matchAll(/\{\{([a-zA-Z0-9_-]+)\}\}/g)].map((match) => match[1]);
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AiServiceError('invalid_output', 'Generated test failed validation', message);
}

function mapGeneratedTest(
  raw: AiGeneratedTest,
  input: {
    topic: TopicConfig;
    config: AiProviderConfig;
    settings: GenerationSettings;
  },
): GeneratedTest {
  const { topic, config, settings } = input;

  assert(
    raw.writingTasks.length === settings.writingTasks,
    `Expected ${settings.writingTasks} writing tasks, received ${raw.writingTasks.length}.`,
  );
  assert(
    raw.clozeExercises.length === settings.clozeExercises,
    `Expected ${settings.clozeExercises} cloze exercises, received ${raw.clozeExercises.length}.`,
  );
  assert(
    raw.writingTasks.length + raw.clozeExercises.length > 0,
    'The test must contain at least one writing task or one cloze exercise.',
  );

  const writingTasks = raw.writingTasks.map((task, index) => ({
    id: `w${index + 1}`,
    situation: task.situation.trim(),
    instruction: task.instruction.trim(),
    requiredStructures:
      task.requiredStructures.length > 0 ? task.requiredStructures.map((item) => item.trim()) : [topic.rules[0].name],
    minWords: Math.min(120, Math.max(10, Math.round(task.minWords))),
  }));

  const writingStructures = normalizeStructure(writingTasks.flatMap((task) => task.requiredStructures).join(' '));
  if (writingTasks.length > 0) {
    assert(
      topic.rules.every((rule) => writingStructures.includes(normalizeStructure(rule.name))),
      'Writing tasks must include every rule from the topic.',
    );
  }

  const clozeExercises = raw.clozeExercises.map((exercise, exerciseIndex) => {
    const exerciseId = `c${exerciseIndex + 1}`;
    const expectedBlankCount = settings.blanksPerExercise;
    const expectedOptionCount = settings.blanksPerExercise + settings.distractorsPerExercise;

    assert(
      exercise.sentences.length === 2,
      `${exerciseId}: expected exactly 2 sentences, received ${exercise.sentences.length}.`,
    );
    assert(
      exercise.blanks.length === expectedBlankCount,
      `${exerciseId}: expected ${expectedBlankCount} blanks, received ${exercise.blanks.length}.`,
    );
    assert(
      exercise.options.length === expectedOptionCount,
      `${exerciseId}: expected ${expectedOptionCount} options, received ${exercise.options.length}.`,
    );

    const rawIds = exercise.blanks.map((blank) => blank.id);
    assert(new Set(rawIds).size === rawIds.length, `${exerciseId}: duplicate blank ids.`);
    assert(
      exercise.blanks.every((blank) =>
        topic.answerBank.some((answer) => normalize(answer) === normalize(blank.answer)),
      ),
      `${exerciseId}: a blank answer is outside the allowed answer bank.`,
    );

    const normalizedOptions = exercise.options.map(normalize);
    assert(
      new Set(normalizedOptions).size === normalizedOptions.length,
      `${exerciseId}: cloze options must be unique.`,
    );
    assert(
      exercise.blanks.every((blank) => normalizedOptions.includes(normalize(blank.answer))),
      `${exerciseId}: every answer must be present in options.`,
    );
    assert(
      new Set(exercise.blanks.map((blank) => normalize(blank.answer))).size === exercise.blanks.length,
      `${exerciseId}: answers must be unique so each option is used once.`,
    );

    const seenBlankIds = new Set<string>();
    const placeholderCounts = new Map<string, number>();

    const sentences = exercise.sentences.map((text, sentenceIndex) => {
      const ids = placeholders(text);
      assert(ids.length > 0, `${exerciseId}: sentence ${sentenceIndex + 1} has no blanks.`);

      for (const id of ids) {
        assert(rawIds.includes(id), `${exerciseId}: placeholder {{${id}}} has no matching blank.`);
        seenBlankIds.add(id);
        placeholderCounts.set(id, (placeholderCounts.get(id) ?? 0) + 1);
      }

      const rewritten = text.replace(/\{\{([a-zA-Z0-9_-]+)\}\}/g, (_, id: string) => `{{${exerciseId}-${id}}}`);

      return {
        id: `${exerciseId}-s${sentenceIndex + 1}`,
        text: rewritten,
      };
    });

    assert(seenBlankIds.size === rawIds.length, `${exerciseId}: every blank must appear in the sentences.`);
    assert(
      rawIds.every((id) => placeholderCounts.get(id) === 1),
      `${exerciseId}: every blank must appear exactly once.`,
    );

    const blanks = exercise.blanks.map((blank) => ({
      id: `${exerciseId}-${blank.id}`,
      answer: blank.answer.trim(),
      explanation: blank.explanation.trim(),
    }));

    return {
      id: exerciseId,
      sentences,
      blanks,
      options: exercise.options.map((option) => option.trim()),
    };
  });

  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    topicId: topic.id,
    topicVersion: topic.version,
    level: settings.level,
    title: raw.title.trim(),
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    status: 'ready',
    providerLabel: config.providerLabel,
    model: config.model,
    promptVersion: TEST_PROMPT_VERSION,
    writingTasks,
    clozeExercises,
    draft: null,
    attemptId: null,
  };
}

export async function generateTest(input: {
  topic: TopicConfig;
  config: AiProviderConfig;
  settings: GenerationSettings;
  apiKey: string;
  signal?: AbortSignal;
}): Promise<GeneratedTest> {
  const { system, prompt } = buildGenerationPrompt(input.topic, input.settings);
  let repairNote = '';
  let lastError: AiServiceError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await callStructured({
        schema: AiGeneratedTestSchema,
        schemaName: 'EnglishTest',
        system,
        prompt: `${prompt}${repairNote}`,
        config: input.config,
        apiKey: input.apiKey,
        signal: input.signal,
      });

      return mapGeneratedTest(raw, input);
    } catch (error) {
      lastError =
        error instanceof AiServiceError
          ? error
          : new AiServiceError('unknown', error instanceof Error ? error.message : String(error));
      if (lastError.code !== 'invalid_output') throw lastError;

      repairNote = `

The previous attempt was rejected by validation:
${lastError.detail ?? lastError.message}

Return a corrected test. Keep all required counts and placeholders exactly valid.`;
    }
  }

  throw lastError ?? new AiServiceError('invalid_output', 'Could not generate a valid test');
}

function validateEvaluation(raw: AiEvaluation, taskIds: string[]) {
  const received = raw.taskResults.map((task) => task.taskId);
  const unique = new Set(received);

  assert(received.length === taskIds.length, `Expected ${taskIds.length} task results, received ${received.length}.`);
  assert(unique.size === taskIds.length, 'Evaluation contains duplicate task ids.');
  assert(
    taskIds.every((id) => unique.has(id)),
    'Evaluation is missing one or more writing tasks.',
  );
}

export async function evaluateWriting(input: {
  topic: TopicConfig;
  test: GeneratedTest;
  writingAnswers: Record<string, string>;
  feedbackLanguage: AppSettings['feedbackLanguage'];
  config: AiProviderConfig;
  apiKey: string;
  signal?: AbortSignal;
}): Promise<AiEvaluation> {
  const { system, prompt } = buildEvaluationPrompt({
    topic: input.topic,
    test: input.test,
    writingAnswers: input.writingAnswers,
    feedbackLanguage: input.feedbackLanguage,
  });
  const taskIds = input.test.writingTasks.map((task) => task.id);

  let lastError: AiServiceError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await callStructured({
        schema: AiEvaluationSchema,
        schemaName: 'EnglishEvaluation',
        system,
        prompt:
          attempt === 0
            ? prompt
            : `${prompt}\n\nThe previous response was invalid: ${lastError?.detail ?? lastError?.message ?? 'unknown error'}. Return all task ids exactly once.`,
        config: { ...input.config, temperature: 0.2 },
        apiKey: input.apiKey,
        signal: input.signal,
      });

      validateEvaluation(raw, taskIds);
      return raw;
    } catch (error) {
      lastError =
        error instanceof AiServiceError
          ? error
          : new AiServiceError('unknown', error instanceof Error ? error.message : String(error));
      if (lastError.code !== 'invalid_output') throw lastError;
    }
  }

  throw lastError ?? new AiServiceError('invalid_output', 'Could not evaluate the writing tasks');
}
