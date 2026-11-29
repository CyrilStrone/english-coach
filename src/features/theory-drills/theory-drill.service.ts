import { type AiProviderConfig, callStructured } from '@local/features/ai/ai.client';
import { AiServiceError } from '@local/features/ai/ai.errors';
import type { FeedbackLanguage } from '@local/features/settings/settings.schema';
import type { TheorySection } from '@local/features/theory/theory.sections';
import type { TopicConfig } from '@local/features/topics/topics.schema';

import {
  buildTheoryDrillPrompt,
  buildTheoryExplainPrompt,
  THEORY_DRILL_PROMPT_VERSION,
  THEORY_DRILL_RECOMMENDED_TASKS,
} from './theory-drill.prompts';
import {
  type AiTheoryDrill,
  AiTheoryDrillSchema,
  AiTheoryExplanationSchema,
  type TheoryDrill,
  type TheoryTask,
} from './theory-drill.schema';

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

const FREQUENCY_ADVERBS = new Set([
  'always',
  'usually',
  'often',
  'sometimes',
  'occasionally',
  'seldom',
  'rarely',
  'hardly ever',
  'never',
]);

function placeholders(text: string) {
  return [...text.matchAll(/\{\{blank\}\}/g)].length;
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AiServiceError('invalid_output', 'Generated theory drill failed validation', message);
}

export function theoryDrillId(input: {
  topicId: string;
  language: FeedbackLanguage;
  feedbackLanguage: FeedbackLanguage;
  sectionId: string;
}) {
  return `${input.topicId}:${input.language}:${input.feedbackLanguage}:${input.sectionId}`;
}

export interface TheoryDrillInput {
  topic: TopicConfig;
  section: TheorySection;
  language: FeedbackLanguage;
  feedbackLanguage: FeedbackLanguage;
  config: AiProviderConfig;
}

export function mapTheoryDrill(raw: AiTheoryDrill, input: TheoryDrillInput): TheoryDrill {
  assert(raw.tasks.length >= 3 && raw.tasks.length <= 6, 'Expected 3 to 6 tasks.');
  assert(
    raw.tasks.some((task) => task.type === 'rule'),
    'The drill must include at least one rule task.',
  );

  const tasks: TheoryTask[] = raw.tasks.map((task, index) => {
    const id = `t${index + 1}`;

    if (task.type === 'cloze') {
      assert(placeholders(task.sentence) === 1, 'The cloze sentence must contain {{blank}} exactly once.');

      const options = shuffle([task.answer.trim(), ...task.distractors.map((item) => item.trim())]);
      const normalizedOptions = options.map(normalize);
      assert(new Set(normalizedOptions).size === options.length, 'Cloze options must be unique.');
      assert(
        !task.distractors.some((item) => normalize(item) === normalize(task.answer)),
        'Cloze distractors must not repeat the answer.',
      );
      const frequencyOptions = normalizedOptions.filter((option) => FREQUENCY_ADVERBS.has(option));
      assert(
        frequencyOptions.length <= 1,
        'A cloze with several frequency adverbs is ambiguous: the sentence would accept more than one answer. Use a transform or rule task instead.',
      );

      return {
        id,
        type: 'cloze',
        sentence: task.sentence.trim(),
        options,
        answer: task.answer.trim(),
        explanation: task.explanation.trim(),
      };
    }

    if (task.type === 'transform') {
      const answers = task.answers.map((item) => item.trim());
      assert(new Set(answers.map(normalize)).size === answers.length, 'Transform answers must be unique.');

      return {
        id,
        type: 'transform',
        source: task.source.trim(),
        instruction: task.instruction.trim(),
        answers,
        explanation: task.explanation.trim(),
      };
    }

    const rawIds = task.blanks.map((blank) => blank.id);
    assert(new Set(rawIds).size === rawIds.length, 'Rule blank ids must be unique.');

    const normalizedAnswers = task.blanks.map((blank) => normalize(blank.answer));
    assert(new Set(normalizedAnswers).size === normalizedAnswers.length, 'Rule answers must be unique.');

    const normalizedOptions = task.options.map(normalize);
    assert(new Set(normalizedOptions).size === normalizedOptions.length, 'Rule options must be unique.');
    assert(
      task.blanks.every((blank) => normalizedOptions.includes(normalize(blank.answer))),
      'Every rule answer must be present in the options.',
    );

    const placeholdersInSentences = task.sentences.flatMap((sentence) =>
      [...sentence.matchAll(/\{\{([a-zA-Z0-9_-]+)\}\}/g)].map((match) => match[1]),
    );
    assert(
      placeholdersInSentences.length === rawIds.length,
      'Every rule blank must appear exactly once in the rule statements.',
    );
    assert(
      rawIds.every((blankId) => placeholdersInSentences.filter((value) => value === blankId).length === 1),
      'Every rule blank must appear exactly once in the rule statements.',
    );
    assert(
      placeholdersInSentences.every((blankId) => rawIds.includes(blankId)),
      'A rule statement references an unknown blank.',
    );

    return {
      id,
      type: 'rule',
      instruction: task.instruction.trim(),
      sentences: task.sentences.map((text, sentenceIndex) => ({
        id: `${id}-s${sentenceIndex + 1}`,
        text: text.trim(),
      })),
      blanks: task.blanks.map((blank) => ({
        id: blank.id,
        answer: blank.answer.trim(),
        explanation: task.explanation.trim(),
      })),
      options: shuffle(task.options.map((option) => option.trim())),
      explanation: task.explanation.trim(),
    };
  });

  return {
    id: theoryDrillId({
      feedbackLanguage: input.feedbackLanguage,
      language: input.language,
      sectionId: input.section.id,
      topicId: input.topic.id,
    }),
    topicId: input.topic.id,
    language: input.language,
    feedbackLanguage: input.feedbackLanguage,
    sectionId: input.section.id,
    sectionTitle: input.section.title,
    sectionHash: input.section.hash,
    providerLabel: input.config.providerLabel,
    model: input.config.model,
    promptVersion: THEORY_DRILL_PROMPT_VERSION,
    createdAt: new Date().toISOString(),
    tasks,
  };
}

export async function generateTheoryDrill(
  input: TheoryDrillInput & {
    apiKey: string;
    signal?: AbortSignal;
  },
): Promise<TheoryDrill> {
  const { system, prompt } = buildTheoryDrillPrompt({
    feedbackLanguage: input.feedbackLanguage,
    recommendedTaskCount: THEORY_DRILL_RECOMMENDED_TASKS,
    section: input.section,
    topic: input.topic,
  });

  let repairNote = '';
  let lastError: AiServiceError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await callStructured({
        schema: AiTheoryDrillSchema,
        schemaName: 'TheoryDrill',
        system,
        prompt: `${prompt}${repairNote}`,
        config: input.config,
        apiKey: input.apiKey,
        signal: input.signal,
      });

      return mapTheoryDrill(raw, input);
    } catch (error) {
      lastError =
        error instanceof AiServiceError
          ? error
          : new AiServiceError('unknown', error instanceof Error ? error.message : String(error));
      if (lastError.code !== 'invalid_output') throw lastError;

      repairNote = `

The previous attempt was rejected by validation:
${lastError.detail ?? lastError.message}

Return a corrected drill that follows all task rules above, includes at least one rule task, and removes any ambiguous cloze.`;
    }
  }

  throw lastError ?? new AiServiceError('invalid_output', 'Could not generate a valid theory drill');
}

export async function evaluateTheoryExplanation(input: {
  topic: TopicConfig;
  sectionTitle: string;
  sectionText: string;
  question: string;
  keyPoints: string[];
  answer: string;
  feedbackLanguage: FeedbackLanguage;
  config: AiProviderConfig;
  apiKey: string;
  signal?: AbortSignal;
}) {
  const { system, prompt } = buildTheoryExplainPrompt({
    answer: input.answer,
    feedbackLanguage: input.feedbackLanguage,
    keyPoints: input.keyPoints,
    question: input.question,
    sectionText: input.sectionText,
    sectionTitle: input.sectionTitle,
    topic: input.topic,
  });

  const raw = await callStructured({
    schema: AiTheoryExplanationSchema,
    schemaName: 'TheoryExplanation',
    system,
    prompt,
    config: { ...input.config, temperature: 0.2 },
    apiKey: input.apiKey,
    signal: input.signal,
  });

  return {
    covered: raw.covered.map((point) => point.trim()).filter(Boolean),
    missing: raw.missing.map((point) => point.trim()).filter(Boolean),
    comment: raw.comment.trim(),
    score: Math.min(100, Math.max(0, Math.round(raw.score))),
  };
}
