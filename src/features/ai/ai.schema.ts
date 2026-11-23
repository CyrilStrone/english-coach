import { z } from 'zod';

export const AiWritingTaskSchema = z.object({
  situation: z.string().min(1),
  instruction: z.string().min(1),
  requiredStructures: z.array(z.string().min(1)).min(1),
  minWords: z.number().int().min(10).max(120),
});

export const AiClozeBlankSchema = z.object({
  id: z.string().min(1),
  answer: z.string().min(1),
  explanation: z.string().min(1),
});

export const AiClozeExerciseSchema = z.object({
  sentences: z.array(z.string().min(1)).length(2),
  blanks: z.array(AiClozeBlankSchema).min(1),
  options: z.array(z.string().min(1)).min(2),
});

export const AiGeneratedTestSchema = z.object({
  title: z.string().min(1),
  writingTasks: z.array(AiWritingTaskSchema).min(1),
  clozeExercises: z.array(AiClozeExerciseSchema).min(1),
});

export const AiWritingTaskResultSchema = z.object({
  taskId: z.string().min(1),
  score: z.number().min(0).max(100),
  targetUse: z.number().min(0).max(100),
  grammar: z.number().min(0).max(100),
  meaning: z.number().min(0).max(100),
  corrected: z.string(),
  feedback: z.string(),
});

export const AiEvaluationSchema = z.object({
  taskResults: z.array(AiWritingTaskResultSchema).min(1),
  summary: z.string().min(1),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  reviewInDays: z.number().int().min(1).max(60),
});

export type AiGeneratedTest = z.infer<typeof AiGeneratedTestSchema>;
export type AiEvaluation = z.infer<typeof AiEvaluationSchema>;
export type AiWritingTaskResult = z.infer<typeof AiWritingTaskResultSchema>;
