import { TopicLevelSchema } from '@local/features/topics/topics.schema';

import { z } from 'zod';

export const WritingTaskSchema = z.object({
  id: z.string().min(1),
  situation: z.string().min(1),
  instruction: z.string().min(1),
  requiredStructures: z.array(z.string().min(1)).min(1),
  minWords: z.number().int().min(10).max(120),
});

export const ClozeSentenceSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const ClozeBlankSchema = z.object({
  id: z.string().min(1),
  answer: z.string().min(1),
  explanation: z.string().min(1),
});

export const ClozeExerciseSchema = z.object({
  id: z.string().min(1),
  sentences: z.array(ClozeSentenceSchema).min(1),
  blanks: z.array(ClozeBlankSchema).min(1),
  options: z.array(z.string().min(1)).min(2),
});

export const TestAnswersSchema = z.object({
  writing: z.record(z.string(), z.string()),
  cloze: z.record(z.string(), z.string()),
  updatedAt: z.string(),
});

export const TestStatusSchema = z.enum(['ready', 'in_progress', 'completed']);

export const GeneratedTestSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1),
  topicVersion: z.number().int().min(1),
  level: TopicLevelSchema,
  title: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  startedAt: z.string().nullable().default(null),
  status: TestStatusSchema.default('ready'),
  providerLabel: z.string(),
  model: z.string(),
  promptVersion: z.string(),
  writingTasks: z.array(WritingTaskSchema).min(1),
  clozeExercises: z.array(ClozeExerciseSchema).min(1),
  draft: TestAnswersSchema.nullable().default(null),
  attemptId: z.string().nullable().default(null),
});

export const WritingTaskResultSchema = z.object({
  taskId: z.string().min(1),
  score: z.number().min(0).max(100),
  targetUse: z.number().min(0).max(100),
  grammar: z.number().min(0).max(100),
  meaning: z.number().min(0).max(100),
  corrected: z.string(),
  feedback: z.string(),
});

export const ClozeItemResultSchema = z.object({
  exerciseId: z.string().min(1),
  blankId: z.string().min(1),
  given: z.string(),
  expected: z.string(),
  correct: z.boolean(),
  explanation: z.string(),
});

export const AttemptEvaluationSchema = z.object({
  summary: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  language: z.enum(['ru-RU', 'en-US']),
});

export const AttemptSchema = z.object({
  id: z.string().min(1),
  testId: z.string().min(1),
  topicId: z.string().min(1),
  level: TopicLevelSchema,
  startedAt: z.string(),
  completedAt: z.string(),
  durationSec: z.number().int().min(0),
  answers: z.object({
    writing: z.record(z.string(), z.string()),
    cloze: z.record(z.string(), z.string()),
  }),
  clozeResult: z.object({
    correct: z.number().int().min(0),
    total: z.number().int().min(0),
    score: z.number().min(0).max(100),
    items: z.array(ClozeItemResultSchema),
  }),
  writingResult: z.object({
    score: z.number().min(0).max(100),
    tasks: z.array(WritingTaskResultSchema),
  }),
  totalScore: z.number().min(0).max(100),
  masteryBefore: z.number().min(0).max(100).nullable(),
  masteryAfter: z.number().min(0).max(100),
  reviewDays: z.number().int().min(1).max(60),
  nextReviewAt: z.string(),
  evaluation: AttemptEvaluationSchema,
  providerLabel: z.string(),
  model: z.string(),
});

export type WritingTask = z.infer<typeof WritingTaskSchema>;
export type ClozeSentence = z.infer<typeof ClozeSentenceSchema>;
export type ClozeBlank = z.infer<typeof ClozeBlankSchema>;
export type ClozeExercise = z.infer<typeof ClozeExerciseSchema>;
export type TestAnswers = z.infer<typeof TestAnswersSchema>;
export type GeneratedTest = z.infer<typeof GeneratedTestSchema>;
export type WritingTaskResult = z.infer<typeof WritingTaskResultSchema>;
export type ClozeItemResult = z.infer<typeof ClozeItemResultSchema>;
export type Attempt = z.infer<typeof AttemptSchema>;
