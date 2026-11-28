import { TopicLevelSchema } from '@local/features/topics/topics.schema';

import { z } from 'zod';

export const CardTypeSchema = z.enum(['fill', 'spot']);
export const CARD_TYPES = CardTypeSchema.options;

const AiCardBaseSchema = z.object({
  topicId: z.string().min(1),
  ruleId: z.string().min(1),
  explanation: z.string().min(1),
});

export const AiFillCardSchema = AiCardBaseSchema.extend({
  type: z.literal('fill'),
  sentence: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(6),
  answer: z.string().min(1),
});

export const AiSpotSegmentSchema = z.object({
  text: z.string().min(1),
  error: z.boolean().default(false),
});

export const AiSpotCardSchema = AiCardBaseSchema.extend({
  type: z.literal('spot'),
  segments: z.array(AiSpotSegmentSchema).min(2).max(8),
});

export const AiCardSchema = z.discriminatedUnion('type', [AiFillCardSchema, AiSpotCardSchema]);

export const AiCardDeckSchema = z.object({
  title: z.string().min(1),
  cards: z.array(AiCardSchema).min(1),
});

export type AiCard = z.infer<typeof AiCardSchema>;
export type AiCardDeck = z.infer<typeof AiCardDeckSchema>;
export type CardType = z.infer<typeof CardTypeSchema>;

export interface FillCard {
  id: string;
  type: 'fill';
  topicId: string;
  ruleId: string;
  sentence: string;
  options: string[];
  answer: string;
  explanation: string;
}

export interface SpotSegment {
  text: string;
  error: boolean;
}

export interface SpotCard {
  id: string;
  type: 'spot';
  topicId: string;
  ruleId: string;
  segments: SpotSegment[];
  explanation: string;
}

export type Card = FillCard | SpotCard;

export interface CardDeck {
  title: string;
  cards: Card[];
}

export const FillCardSchema = z.object({
  id: z.string().min(1),
  type: z.literal('fill'),
  topicId: z.string().min(1),
  ruleId: z.string().min(1),
  sentence: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  answer: z.string().min(1),
  explanation: z.string().min(1),
});

export const SpotSegmentSchema = z.object({
  text: z.string().min(1),
  error: z.boolean(),
});

export const SpotCardSchema = z.object({
  id: z.string().min(1),
  type: z.literal('spot'),
  topicId: z.string().min(1),
  ruleId: z.string().min(1),
  segments: z.array(SpotSegmentSchema).min(2),
  explanation: z.string().min(1),
});

export const CardSchema = z.discriminatedUnion('type', [FillCardSchema, SpotCardSchema]);

export const CardDeckSchema = z.object({
  title: z.string().min(1),
  cards: z.array(CardSchema).min(1),
});

export const CardAnswerSchema = z.object({
  cardId: z.string().min(1),
  topicId: z.string().min(1),
  ruleId: z.string().min(1),
  type: CardTypeSchema,
  correct: z.boolean(),
  given: z.string(),
  expected: z.string(),
  sentence: z.string(),
  explanation: z.string(),
});

export const CardSessionStatusSchema = z.enum(['created', 'incomplete', 'completed']).default('completed');

export const CardSessionSchema = z.object({
  id: z.string().min(1),
  status: CardSessionStatusSchema,
  mode: z.enum(['topic', 'review']),
  level: TopicLevelSchema,
  topicIds: z.array(z.string().min(1)).min(1),
  startedAt: z.string(),
  completedAt: z.string(),
  durationSec: z.number().int().min(0),
  cardCount: z.number().int().min(0),
  correctCount: z.number().int().min(0),
  score: z.number().min(0).max(100),
  providerLabel: z.string(),
  model: z.string(),
  answers: z.array(CardAnswerSchema),
  /** Snapshot of the generated deck, so the exact same cards can be replayed. */
  deck: CardDeckSchema.nullable().optional(),
});

export type CardAnswer = z.infer<typeof CardAnswerSchema>;
export type CardSession = z.infer<typeof CardSessionSchema>;
export type CardSessionStatus = z.infer<typeof CardSessionStatusSchema>;
