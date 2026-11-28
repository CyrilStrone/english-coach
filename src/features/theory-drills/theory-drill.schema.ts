import { z } from 'zod';

export const TheoryLanguageSchema = z.enum(['ru-RU', 'en-US']);

export const TheoryTaskTypeSchema = z.enum(['cloze', 'transform', 'rule', 'explain']);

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

export const AiTheoryRuleBlankSchema = z.object({
  id: z.string().min(1),
  answer: z.string().min(1),
});

export const AiTheoryRuleTaskSchema = z.object({
  type: z.literal('rule'),
  instruction: z.string().min(1),
  sentences: z.array(z.string().min(1)).min(1).max(6),
  blanks: z.array(AiTheoryRuleBlankSchema).min(1).max(8),
  options: z.array(z.string().min(1)).min(2).max(12),
  explanation: z.string().min(1),
});

export const AiTheoryTaskSchema = z.discriminatedUnion('type', [
  AiTheoryClozeTaskSchema,
  AiTheoryTransformTaskSchema,
  AiTheoryRuleTaskSchema,
]);

export const AiTheoryDrillSchema = z.object({
  tasks: z.array(AiTheoryTaskSchema).min(3).max(6),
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

export const TheoryRuleSentenceSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const TheoryRuleBlankSchema = z.object({
  id: z.string().min(1),
  answer: z.string().min(1),
  explanation: z.string().min(1),
});

export const TheoryRuleTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('rule'),
  instruction: z.string().min(1),
  sentences: z.array(TheoryRuleSentenceSchema).min(1),
  blanks: z.array(TheoryRuleBlankSchema).min(1),
  options: z.array(z.string().min(1)).min(2),
  explanation: z.string().min(1),
});

export const TheoryTaskSchema = z.discriminatedUnion('type', [
  TheoryClozeTaskSchema,
  TheoryTransformTaskSchema,
  TheoryExplainTaskSchema,
  TheoryRuleTaskSchema,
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

export const TheoryBlankResultSchema = z.object({
  blankId: z.string().min(1),
  given: z.string(),
  expected: z.string(),
  correct: z.boolean(),
});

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
  blanks: z.array(TheoryBlankResultSchema).default([]),
});

export const TheorySessionStatusSchema = z.enum(['created', 'incomplete', 'completed']).default('completed');

export const TheorySessionSchema = z.object({
  id: z.string().min(1),
  status: TheorySessionStatusSchema,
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
  taskCount: z.number().int().min(0),
  providerLabel: z.string(),
  model: z.string(),
  /** Snapshot so the exact same drill can be replayed from history. */
  tasks: z.array(TheoryTaskSchema).min(1),
  results: z.array(TheoryTaskResultSchema),
});

export type AiTheoryClozeTask = z.infer<typeof AiTheoryClozeTaskSchema>;
export type AiTheoryTransformTask = z.infer<typeof AiTheoryTransformTaskSchema>;
export type AiTheoryExplainTask = z.infer<typeof AiTheoryExplainTaskSchema>;
export type AiTheoryRuleTask = z.infer<typeof AiTheoryRuleTaskSchema>;
export type AiTheoryTask = z.infer<typeof AiTheoryTaskSchema>;
export type AiTheoryDrill = z.infer<typeof AiTheoryDrillSchema>;
export type AiTheoryExplanation = z.infer<typeof AiTheoryExplanationSchema>;
export type TheoryTask = z.infer<typeof TheoryTaskSchema>;
export type TheoryClozeTask = z.infer<typeof TheoryClozeTaskSchema>;
export type TheoryTransformTask = z.infer<typeof TheoryTransformTaskSchema>;
export type TheoryExplainTask = z.infer<typeof TheoryExplainTaskSchema>;
export type TheoryRuleTask = z.infer<typeof TheoryRuleTaskSchema>;
export type TheoryDrill = z.infer<typeof TheoryDrillSchema>;
export type TheoryTaskResult = z.infer<typeof TheoryTaskResultSchema>;
export type TheoryBlankResult = z.infer<typeof TheoryBlankResultSchema>;
export type TheorySession = z.infer<typeof TheorySessionSchema>;
export type TheorySessionStatus = z.infer<typeof TheorySessionStatusSchema>;
