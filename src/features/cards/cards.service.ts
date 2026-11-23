import type { AiProviderConfig } from '@local/features/ai/ai.client';
import { callStructured } from '@local/features/ai/ai.client';
import { AiServiceError } from '@local/features/ai/ai.errors';
import type { TopicConfig } from '@local/features/topics/topics.schema';

import { buildCardsPrompt, type CardDeckMode, type CardGenerationSettings, getCardTypeCounts } from './cards.prompts';
import {
  type AiCard,
  type AiCardDeck,
  AiCardDeckSchema,
  type Card,
  type CardDeck,
  type FillCard,
  type SpotCard,
} from './cards.schema';

const BLANK = '___';

export function normalizeCardValue(value: string) {
  return value.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AiServiceError('invalid_output', 'Generated cards failed validation', message);
}

function cardSentence(card: Card) {
  return card.type === 'fill' ? card.sentence : card.segments.map((segment) => segment.text).join(' ');
}

function mapFillCard(card: Extract<AiCard, { type: 'fill' }>, topic: TopicConfig, id: string): FillCard {
  const runs = card.sentence.match(/_{2,}/g) ?? [];
  assert(runs.length === 1, `${id}: the sentence must contain exactly one blank written as ___.`);

  const options = card.options.map((option) => option.trim());
  assert(options.length === 3 || options.length === 4, `${id}: expected 3 or 4 options, received ${options.length}.`);
  assert(new Set(options.map(normalizeCardValue)).size === options.length, `${id}: options must be unique.`);

  const answer = options.find((option) => normalizeCardValue(option) === normalizeCardValue(card.answer));
  assert(answer, `${id}: the answer must exactly match one of the options.`);
  assert(
    topic.answerBank.some((item) => normalizeCardValue(item) === normalizeCardValue(answer)),
    `${id}: the answer is outside the topic answer bank.`,
  );

  return {
    id,
    type: 'fill',
    topicId: topic.id,
    ruleId: card.ruleId,
    sentence: card.sentence.replace(/_{2,}/g, BLANK).trim(),
    options,
    answer,
    explanation: card.explanation.trim(),
  };
}

function mapSpotCard(card: Extract<AiCard, { type: 'spot' }>, topic: TopicConfig, id: string): SpotCard {
  const segments = card.segments.map((segment) => ({ text: segment.text.trim(), error: segment.error }));
  assert(segments.length >= 3 && segments.length <= 7, `${id}: expected 3-7 segments, received ${segments.length}.`);
  assert(
    segments.every((segment) => segment.text.length > 0),
    `${id}: segments must not be empty.`,
  );
  assert(
    segments.filter((segment) => segment.error).length === 1,
    `${id}: exactly one segment must contain the error.`,
  );

  return {
    id,
    type: 'spot',
    topicId: topic.id,
    ruleId: card.ruleId,
    segments,
    explanation: card.explanation.trim(),
  };
}

export function mapAiCardDeck(
  raw: AiCardDeck,
  input: { topics: TopicConfig[]; settings: CardGenerationSettings; mode: CardDeckMode },
): CardDeck {
  const { topics, settings } = input;
  const expected = getCardTypeCounts(settings);

  assert(
    raw.cards.length === settings.cardCount,
    `Expected ${settings.cardCount} cards, received ${raw.cards.length}.`,
  );

  const fillCount = raw.cards.filter((card) => card.type === 'fill').length;
  assert(fillCount === expected.fill, `Expected ${expected.fill} fill cards, received ${fillCount}.`);

  const topicsById = new Map(topics.map((topic) => [topic.id, topic]));
  const seenSentences = new Set<string>();
  const usedTopics = new Set<string>();

  const cards = raw.cards.map((card, index) => {
    const id = `card-${index + 1}`;
    const topic = topicsById.get(card.topicId);
    assert(topic, `${id}: unknown topicId "${card.topicId}".`);
    assert(
      topic.rules.some((rule) => rule.id === card.ruleId),
      `${id}: unknown ruleId "${card.ruleId}" for topic "${topic.id}".`,
    );

    const mapped = card.type === 'fill' ? mapFillCard(card, topic, id) : mapSpotCard(card, topic, id);
    const sentenceKey = normalizeCardValue(cardSentence(mapped));
    assert(!seenSentences.has(sentenceKey), `${id}: the sentence is repeated inside the deck.`);

    seenSentences.add(sentenceKey);
    usedTopics.add(mapped.topicId);
    return mapped;
  });

  if (input.mode === 'review' && topics.length <= settings.cardCount) {
    assert(usedTopics.size === topics.length, 'Review cards must cover every topic in the deck.');
  }

  return { title: raw.title.trim(), cards };
}

export async function generateCardDeck(input: {
  topics: TopicConfig[];
  settings: CardGenerationSettings;
  mode: CardDeckMode;
  config: AiProviderConfig;
  apiKey: string;
  signal?: AbortSignal;
}): Promise<CardDeck> {
  assert(input.topics.length > 0, 'At least one topic is required.');

  const { system, prompt } = buildCardsPrompt(input);
  let repairNote = '';
  let lastError: AiServiceError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await callStructured({
        schema: AiCardDeckSchema,
        schemaName: 'EnglishCards',
        system,
        prompt: `${prompt}${repairNote}`,
        config: input.config,
        apiKey: input.apiKey,
        signal: input.signal,
      });

      return mapAiCardDeck(raw, input);
    } catch (error) {
      lastError =
        error instanceof AiServiceError
          ? error
          : new AiServiceError('unknown', error instanceof Error ? error.message : String(error));

      if (lastError.code !== 'invalid_output') throw lastError;

      repairNote = `

The previous attempt was rejected by validation:
${lastError.detail ?? lastError.message}

Return a corrected deck. Keep the exact card count, type mix, ___, and one error segment per spot card.`;
    }
  }

  throw lastError ?? new AiServiceError('invalid_output', 'Could not generate a valid card deck');
}

export function getCardAnswer(card: Card) {
  return card.type === 'fill' ? card.answer : (card.segments.find((segment) => segment.error)?.text ?? '');
}

export function getCardSentence(card: Card) {
  return cardSentence(card);
}

export function gradeCard(card: Card, given: string) {
  return normalizeCardValue(given) === normalizeCardValue(getCardAnswer(card));
}
