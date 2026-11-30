import { z } from 'zod';

export const LocalizedTextSchema = z.object({
  'ru-RU': z.string().min(1),
  'en-US': z.string().min(1),
});

export const TestModeSchema = z.enum(['test', 'cards', 'theory-review']);

export const PromptSetSchema = z.object({
  generation: z.string().default(''),
  test: z.string().default(''),
  cards: z.string().default(''),
  theoryReview: z.string().default(''),
});

const EMPTY_PROMPTS = { generation: '', test: '', cards: '', theoryReview: '' };

export const PackGroupSchema = z.object({
  id: z.string().min(1),
  title: LocalizedTextSchema.optional(),
  order: z.number().int().min(0).default(100),
});

export const PackRuleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  summary: z.string().default(''),
  keyPoints: z.array(z.string()).default([]),
  examples: z.array(z.string()).default([]),
});

export const TestTaskTypeSchema = z.enum([
  'single-choice',
  'multiple-choice',
  'short-answer',
  'cloze',
  'spot-error',
  'open-response',
]);

export const PackGenerationSchema = z.object({
  enabled: z.boolean().default(true),
  instructions: z.string().default(''),
  taskTypes: z
    .array(TestTaskTypeSchema)
    .min(1)
    .default([...TestTaskTypeSchema.options]),
});

export const ModeSettingsSchema = z.object({
  taskCount: z.number().int().min(1).max(20).optional(),
  taskTypes: z.array(TestTaskTypeSchema).min(1).optional(),
});

export const PackModeSettingsSchema = z.object({
  test: ModeSettingsSchema.optional(),
  cards: ModeSettingsSchema.optional(),
  'theory-review': ModeSettingsSchema.optional(),
});

export const PackTestSetRefSchema = z.object({
  mode: TestModeSchema.default('test'),
  path: z.string().min(1),
});

export const PackClozeOptionGroupSchema = z.object({
  id: z.string().min(1),
  maxSelected: z.number().int().min(1).default(1),
  options: z.array(z.string().min(1)).min(2),
});

export const PackValidationSchema = z.object({
  cloze: z
    .object({
      optionGroups: z.array(PackClozeOptionGroupSchema).default([]),
    })
    .default({ optionGroups: [] }),
});

export const PackCatalogEntrySchema = z.object({
  id: z.string().min(1),
  group: z.string().min(1),
  level: z.string().min(1).optional(),
  order: z.number().int().min(0).default(100),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  theory: z.record(z.string(), z.string()).default({}),
  testSets: z.array(PackTestSetRefSchema).default([]),
  rules: z.array(PackRuleSchema).default([]),
  promptNotes: z.array(z.string().min(1)).default([]),
  prompts: PromptSetSchema.default(EMPTY_PROMPTS),
  validation: PackValidationSchema.default({ cloze: { optionGroups: [] } }),
  modeSettings: PackModeSettingsSchema.optional(),
});

export const PackConfigSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().min(1),
    version: z.string().min(1),
    title: LocalizedTextSchema,
    description: LocalizedTextSchema,
    language: z.string().min(1),
    tags: z.array(z.string().min(1)).default([]),
    groups: z.array(PackGroupSchema).min(1),
    levels: z.array(z.string().min(1)).default([]),
    catalog: z.array(PackCatalogEntrySchema).min(1),
    prompts: PromptSetSchema.default(EMPTY_PROMPTS),
    generation: PackGenerationSchema.default({
      enabled: true,
      instructions: '',
      taskTypes: [...TestTaskTypeSchema.options],
    }),
    modeSettings: PackModeSettingsSchema.optional(),
  })
  .superRefine((pack, context) => {
    const groups = new Set<string>();
    for (const group of pack.groups) {
      if (groups.has(group.id)) context.addIssue({ code: 'custom', message: `Duplicate group: ${group.id}` });
      groups.add(group.id);
    }

    const entries = new Set<string>();
    for (const entry of pack.catalog) {
      if (entries.has(entry.id)) context.addIssue({ code: 'custom', message: `Duplicate catalog entry: ${entry.id}` });
      entries.add(entry.id);
      if (!groups.has(entry.group)) {
        context.addIssue({ code: 'custom', message: `Unknown group "${entry.group}" in entry ${entry.id}` });
      }
    }
  });

export const ManifestPackSchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  language: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  packUrl: z.string().min(1),
});

export const ManifestSchema = z.object({
  schemaVersion: z.literal(1),
  packs: z.array(ManifestPackSchema),
});

export const InstalledPackSchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  language: z.string().min(1),
  tags: z.array(z.string().min(1)),
  sourceUrl: z.string().min(1),
  installedAt: z.string(),
  updatedAt: z.string(),
  config: PackConfigSchema,
  theory: z.record(z.string(), z.string()),
});

export const TestOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const SingleChoiceTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('single-choice'),
  prompt: z.string().min(1),
  options: z.array(TestOptionSchema).min(2),
  answer: z.string().min(1),
  explanation: z.string().optional(),
});

export const MultipleChoiceTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('multiple-choice'),
  prompt: z.string().min(1),
  options: z.array(TestOptionSchema).min(2),
  answers: z.array(z.string().min(1)).min(1),
  explanation: z.string().optional(),
});

export const ShortAnswerTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('short-answer'),
  prompt: z.string().min(1),
  accepted: z.array(z.string().min(1)).min(1),
  explanation: z.string().optional(),
});

export const ClozeBlankSchema = z.object({
  id: z.string().min(1),
  answer: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  explanation: z.string().optional(),
});

export const ClozeTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('cloze'),
  prompt: z.string().optional(),
  text: z.string().min(1),
  blanks: z.array(ClozeBlankSchema).min(1),
  explanation: z.string().optional(),
});

export const SpotSegmentSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  error: z.boolean(),
});

export const SpotErrorTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('spot-error'),
  prompt: z.string().min(1),
  segments: z.array(SpotSegmentSchema).min(2),
  explanation: z.string().optional(),
});

export const OpenResponseTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('open-response'),
  prompt: z.string().min(1),
  rubric: z.string().min(1),
  minWords: z.number().int().min(0).default(0),
  explanation: z.string().optional(),
});

export const TestTaskSchema = z.discriminatedUnion('type', [
  SingleChoiceTaskSchema,
  MultipleChoiceTaskSchema,
  ShortAnswerTaskSchema,
  ClozeTaskSchema,
  SpotErrorTaskSchema,
  OpenResponseTaskSchema,
]);

export const TestSetSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  version: z.string().min(1),
  mode: TestModeSchema.default('test'),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema.optional(),
  sectionId: z.string().min(1).optional(),
  sectionTitle: z.string().min(1).optional(),
  tasks: z.array(TestTaskSchema).min(1),
});

export const TaskAnswerSchema = z.object({
  taskId: z.string().min(1),
  type: TestTaskTypeSchema,
  value: z.union([z.string(), z.array(z.string()), z.record(z.string(), z.string())]),
});

export const TaskEvaluationSchema = z.object({
  taskId: z.string().min(1),
  score: z.number().min(0).max(100),
  comment: z.string(),
});

export const InstalledTestSetSchema = z.object({
  key: z.string().min(1),
  packId: z.string().min(1),
  entryId: z.string().min(1),
  version: z.string().min(1),
  source: z.enum(['pack', 'user', 'generated']),
  data: TestSetSchema,
});

export const PackAttemptSchema = z.object({
  id: z.string().min(1),
  packId: z.string().min(1),
  entryId: z.string().min(1),
  testSetKey: z.string().min(1),
  testSetTitle: LocalizedTextSchema,
  mode: TestModeSchema,
  score: z.number().min(0).max(100),
  correct: z.number().int().min(0),
  total: z.number().int().min(1),
  answers: z.array(TaskAnswerSchema),
  evaluations: z.array(TaskEvaluationSchema).default([]),
  startedAt: z.string(),
  completedAt: z.string(),
});

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;
export type TestMode = z.infer<typeof TestModeSchema>;
export type PromptSet = z.infer<typeof PromptSetSchema>;
export type PackGroup = z.infer<typeof PackGroupSchema>;
export type PackCatalogEntry = z.infer<typeof PackCatalogEntrySchema>;
export type PackConfig = z.infer<typeof PackConfigSchema>;
export type ManifestPack = z.infer<typeof ManifestPackSchema>;
export type Manifest = z.infer<typeof ManifestSchema>;
export type InstalledPack = z.infer<typeof InstalledPackSchema>;
export type ModeSettings = z.infer<typeof ModeSettingsSchema>;
export type PackModeSettings = z.infer<typeof PackModeSettingsSchema>;
export type TestTaskType = z.infer<typeof TestTaskTypeSchema>;
export type TestTask = z.infer<typeof TestTaskSchema>;
export type TestSet = z.infer<typeof TestSetSchema>;
export type TaskAnswer = z.infer<typeof TaskAnswerSchema>;
export type TaskEvaluation = z.infer<typeof TaskEvaluationSchema>;
export type InstalledTestSet = z.infer<typeof InstalledTestSetSchema>;
export type PackAttempt = z.infer<typeof PackAttemptSchema>;
export type PackSection = PackCatalogEntry;
