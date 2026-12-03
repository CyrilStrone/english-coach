import { z } from 'zod';

export const PracticeKindSchema = z.enum(['essay', 'translation']);

/** Translation direction: source language → target language. */
export const PracticeDirectionSchema = z.enum(['ru-en', 'en-ru']);

export const PracticeEvaluationSchema = z.object({
  score: z.number().min(0).max(100),
  comment: z.string().min(1),
});

/**
 * One cross-topic practice session: an essay or a translation prompt generated
 * from several catalog entries, with the learner answer and the AI evaluation.
 */
export const PracticeSessionSchema = z.object({
  id: z.string().min(1),
  packId: z.string().min(1),
  kind: PracticeKindSchema,
  level: z.string().min(1),
  entryIds: z.array(z.string()).default([]),
  /** Optional essay or translation theme/scenario; when empty the AI invents one. */
  topic: z.string().optional(),
  direction: PracticeDirectionSchema.optional(),
  title: z.string().min(1),
  prompt: z.string().min(1),
  rubric: z.string().min(1),
  source: z.string().optional(),
  reference: z.string().optional(),
  minWords: z.number().int().min(0).default(0),
  answer: z.string().default(''),
  evaluation: PracticeEvaluationSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().optional(),
});

export type PracticeKind = z.infer<typeof PracticeKindSchema>;
export type PracticeDirection = z.infer<typeof PracticeDirectionSchema>;
export type PracticeEvaluation = z.infer<typeof PracticeEvaluationSchema>;
export type PracticeSession = z.infer<typeof PracticeSessionSchema>;
