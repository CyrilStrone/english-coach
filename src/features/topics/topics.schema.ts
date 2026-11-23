import { z } from 'zod';

export const LocalizedTextSchema = z.object({
  'ru-RU': z.string().min(1),
  'en-US': z.string().min(1),
});

export const TopicRuleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  summary: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(1),
  examples: z.array(z.string().min(1)).min(1),
});

export const TopicGenerationSchema = z.object({
  writing: z.object({
    tasks: z.number().int().min(1).max(8),
    minWordsPerTask: z.number().int().min(10).max(120),
  }),
  cloze: z.object({
    exercises: z.number().int().min(1).max(8),
    blanksPerExercise: z.number().int().min(1).max(4),
    distractorsPerExercise: z.number().int().min(1).max(4),
  }),
});

export const TOPIC_LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;

export const TopicLevelSchema = z.enum(TOPIC_LEVELS);

export const TopicConfigSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().min(1),
  level: TopicLevelSchema,
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  rules: z.array(TopicRuleSchema).min(1),
  generation: TopicGenerationSchema,
  answerBank: z.array(z.string().min(1)).min(2),
  promptNotes: z.array(z.string().min(1)).default([]),
});

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;
export type TopicRule = z.infer<typeof TopicRuleSchema>;
export type TopicConfig = z.infer<typeof TopicConfigSchema>;
export type TopicLevel = TopicConfig['level'];
