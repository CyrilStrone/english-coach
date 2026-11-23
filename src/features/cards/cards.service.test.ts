import { AiServiceError } from '@local/features/ai/ai.errors';
import type { TopicConfig } from '@local/features/topics/topics.schema';

import { describe, expect, it } from 'vitest';

import { type CardGenerationSettings, getCardTypeCounts } from './cards.prompts';
import type { AiCardDeck } from './cards.schema';
import { gradeCard, mapAiCardDeck } from './cards.service';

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
  answerBank: ['go', 'goes', 'like', 'likes'],
  promptNotes: [],
};

const settings: CardGenerationSettings = {
  level: 'A1',
  cardCount: 3,
  types: ['fill', 'spot'],
  feedbackLanguage: 'ru-RU',
};

function validDeck(): AiCardDeck {
  return {
    title: 'Present Simple deck',
    cards: [
      {
        type: 'fill',
        topicId: topic.id,
        ruleId: 'present-simple-forms',
        explanation: 'He/she/it takes -s.',
        sentence: 'She ___ to school every day.',
        options: ['go', 'goes', 'going'],
        answer: 'goes',
      },
      {
        type: 'fill',
        topicId: topic.id,
        ruleId: 'present-simple-forms',
        explanation: 'I/you/we/they take the base verb.',
        sentence: 'I ___ coffee in the morning.',
        options: ['like', 'likes', 'liking'],
        answer: 'like',
      },
      {
        type: 'spot',
        topicId: topic.id,
        ruleId: 'present-simple-forms',
        explanation: 'After she we need goes.',
        segments: [
          { text: 'She', error: false },
          { text: 'go', error: true },
          { text: 'to school every day.', error: false },
        ],
      },
    ],
  };
}

describe('card generation mapping', () => {
  it('maps a valid mixed deck and canonicalises answers', () => {
    const deck = mapAiCardDeck(validDeck(), { topics: [topic], settings, mode: 'topic' });

    expect(deck.cards).toHaveLength(3);
    expect(deck.cards.map((card) => card.id)).toEqual(['card-1', 'card-2', 'card-3']);
    expect(deck.cards[0].type).toBe('fill');
    if (deck.cards[0].type === 'fill') expect(deck.cards[0].answer).toBe('goes');
    expect(gradeCard(deck.cards[0], 'goes')).toBe(true);
    expect(gradeCard(deck.cards[0], 'go')).toBe(false);
    expect(gradeCard(deck.cards[2], 'go')).toBe(true);
  });

  it('uses a 60/40 type split for mixed decks', () => {
    expect(getCardTypeCounts(settings)).toEqual({ fill: 2, spot: 1 });
    expect(getCardTypeCounts({ ...settings, types: ['fill'] })).toEqual({ fill: 3, spot: 0 });
  });

  it('rejects a fill card without a blank', () => {
    const deck = validDeck();
    deck.cards[0] = {
      ...deck.cards[0],
      sentence: 'She goes to school every day.',
    } as AiCardDeck['cards'][number];

    expect(() => mapAiCardDeck(deck, { topics: [topic], settings, mode: 'topic' })).toThrow(AiServiceError);
  });

  it('rejects a spot card without exactly one error', () => {
    const deck = validDeck();
    deck.cards[2] = {
      type: 'spot',
      topicId: topic.id,
      ruleId: 'present-simple-forms',
      explanation: 'Broken card.',
      segments: [
        { text: 'She', error: true },
        { text: 'go', error: true },
        { text: 'home.', error: false },
      ],
    };

    try {
      mapAiCardDeck(deck, { topics: [topic], settings, mode: 'topic' });
      throw new Error('Expected validation to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(AiServiceError);
      expect((error as AiServiceError).code).toBe('invalid_output');
    }
  });
});
