import { z } from 'zod';

export const TheoryLanguageSchema = z.enum(['ru-RU', 'en-US']);

export const TheoryTaskTypeSchema = z.enum(['cloze', 'transform', 'explain']);

/* ---------- AI response ---------- */

export const AiTheoryClozeTaskSchema = z.object({
  type: z.literal('cloze'),
  sentence: z.string().min(1),
  answer: z.string().min(1),
  distractors: z.array(z.string().min(1)).length(3),
  explanation: z.string().min(1),
});

export const AiTheoryTransformTaskSchema = z.object({
  type: z.literal('transform'),
  source: z.string().min(1),
  instruction: z.string().min(1),
  answers: z.array(z.string().min(1)).min(1).max(4),
  explanation: z.string().min(1),
});

export const AiTheoryExplainTaskSchema = z.object({
  type: z.literal('explain'),
  prompt: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(2).max(6),
});

export const AiTheoryTaskSchema = z.discriminatedUnion('type', [
  AiTheoryClozeTaskSchema,
  AiTheoryTransformTaskSchema,
  AiTheoryExplainTaskSchema,
]);

export const AiTheoryDrillSchema = z.object({
  tasks: z.array(AiTheoryTaskSchema).length(3),
});

export const AiTheoryExplanationSchema = z.object({
  score: z.number().min(0).max(100),
  covered: z.array(z.string()),
  missing: z.array(z.string()),
  comment: z.string().min(1),
});

/* ---------- Stored tasks ---------- */

export const TheoryClozeTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('cloze'),
  sentence: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  answer: z.string().min(1),
  explanation: z.string().min(1),
});

export const TheoryTransformTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('transform'),
  source: z.string().min(1),
  instruction: z.string().min(1),
  answers: z.array(z.string().min(1)).min(1),
  explanation: z.string().min(1),
});

export const TheoryExplainTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('explain'),
  prompt: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(1),
});

export const TheoryTaskSchema = z.discriminatedUnion('type', [
  TheoryClozeTaskSchema,
  TheoryTransformTaskSchema,
  TheoryExplainTaskSchema,
]);

export const TheoryDrillSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1),
  language: TheoryLanguageSchema,
  feedbackLanguage: TheoryLanguageSchema,
  sectionId: z.string().min(1),
  sectionTitle: z.string().min(1),
  sectionHash: z.string().min(1),
  providerLabel: z.string(),
  model: z.string(),
  promptVersion: z.string(),
  createdAt: z.string(),
  tasks: z.array(TheoryTaskSchema).min(1),
});

/* ---------- Stored sessions ---------- */

export const TheoryTaskResultSchema = z.object({
  taskId: z.string().min(1),
  type: TheoryTaskTypeSchema,
  given: z.string(),
  correct: z.boolean(),
  score: z.number().min(0).max(100),
  expected: z.string(),
  explanation: z.string().nullable().default(null),
  missingPoints: z.array(z.string()).default([]),
  coveredPoints: z.array(z.string()).default([]),
  comment: z.string().nullable().default(null),
});

export const TheorySessionSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1),
  language: TheoryLanguageSchema,
  feedbackLanguage: TheoryLanguageSchema,
  sectionId: z.string().min(1),
  sectionTitle: z.string().min(1),
  startedAt: z.string(),
  completedAt: z.string(),
  durationSec: z.number().int().min(0),
  score: z.number().min(0).max(100),
  correctCount: z.number().int().min(0),
  taskCount: z.number().int().min(1),
  providerLabel: z.string(),
  model: z.string(),
  /** Snapshot so the exact same drill can be replayed from history. */
  tasks: z.array(TheoryTaskSchema).min(1),
  results: z.array(TheoryTaskResultSchema).min(1),
});

export type AiTheoryClozeTask = z.infer<typeof AiTheoryClozeTaskSchema>;
export type AiTheoryTransformTask = z.infer<typeof AiTheoryTransformTaskSchema>;
export type AiTheoryExplainTask = z.infer<typeof AiTheoryExplainTaskSchema>;
export type AiTheoryTask = z.infer<typeof AiTheoryTaskSchema>;
export type AiTheoryDrill = z.infer<typeof AiTheoryDrillSchema>;
export type AiTheoryExplanation = z.infer<typeof AiTheoryExplanationSchema>;
export type TheoryTask = z.infer<typeof TheoryTaskSchema>;
export type TheoryClozeTask = z.infer<typeof TheoryClozeTaskSchema>;
export type TheoryTransformTask = z.infer<typeof TheoryTransformTaskSchema>;
export type TheoryExplainTask = z.infer<typeof TheoryExplainTaskSchema>;
export type TheoryDrill = z.infer<typeof TheoryDrillSchema>;
export type TheoryTaskResult = z.infer<typeof TheoryTaskResultSchema>;
export type TheorySession = z.infer<typeof TheorySessionSchema>;
