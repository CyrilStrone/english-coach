import { z } from 'zod';

export const LocalizedTextSchema = z.object({
  'ru-RU': z.string().min(1),
  'en-US': z.string().min(1),
});

/** Packs v1 stored metadata in both UI languages; v2 stores one string. */
const PackTextSchema = z.union([z.string().min(1), LocalizedTextSchema]);
type PackText = z.infer<typeof PackTextSchema>;

function textFor(value: PackText, locale: 'ru-RU' | 'en-US') {
  return typeof value === 'string' ? value : value[locale];
}

function localeFor(language: string): 'ru-RU' | 'en-US' {
  return language.toLowerCase().startsWith('en') ? 'en-US' : 'ru-RU';
}

function theoryLanguageFor(locale: 'ru-RU' | 'en-US') {
  return locale === 'en-US' ? 'en' : 'ru';
}

export const TestModeSchema = z.enum(['test', 'cards', 'theory-review']);

/**
 * Per-pack decoration for the subject cards. The accent is a plain hex colour
 * so packs can theme themselves without shipping images.
 */
export const PackAppearanceSchema = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Accent must be a hex colour like #2563eb')
    .optional(),
  pattern: z.enum(['grid', 'dots', 'stripes', 'waves']).default('grid'),
});

export type PackAppearance = z.infer<typeof PackAppearanceSchema>;

export const PromptSetSchema = z.object({
  generation: z.string().default(''),
  test: z.string().default(''),
  cards: z.string().default(''),
  theoryReview: z.string().default(''),
});

const EMPTY_PROMPTS = { generation: '', test: '', cards: '', theoryReview: '' };

export const PackGroupSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).optional(),
  order: z.number().int().min(0).default(100),
});

const PackGroupV1Schema = z.object({
  id: z.string().min(1),
  title: PackTextSchema.optional(),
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
  'word-order',
  'code-line',
  'code-block',
]);

/** Types every pack gets unless it opts into the code tasks explicitly. */
const BASE_TASK_TYPES = [
  'single-choice',
  'multiple-choice',
  'short-answer',
  'cloze',
  'spot-error',
  'open-response',
] as const;

export const PackGenerationSchema = z.object({
  enabled: z.boolean().default(true),
  instructions: z.string().default(''),
  taskTypes: z
    .array(TestTaskTypeSchema)
    .min(1)
    .default([...BASE_TASK_TYPES]),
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

const catalogEntryCommon = {
  id: z.string().min(1),
  group: z.string().min(1),
  level: z.string().min(1).optional(),
  order: z.number().int().min(0).default(100),
  testSets: z.array(PackTestSetRefSchema).default([]),
  rules: z.array(PackRuleSchema).default([]),
  promptNotes: z.array(z.string().min(1)).default([]),
  prompts: PromptSetSchema.default(EMPTY_PROMPTS),
  validation: PackValidationSchema.default({ cloze: { optionGroups: [] } }),
  modeSettings: PackModeSettingsSchema.optional(),
};

export const PackCatalogEntrySchema = z.object({
  ...catalogEntryCommon,
  title: z.string().min(1),
  description: z.string().min(1),
  theory: z.string().default(''),
});

const PackCatalogEntryV1Schema = z.object({
  ...catalogEntryCommon,
  title: PackTextSchema,
  description: PackTextSchema,
  theory: z.record(z.string(), z.string()).default({}),
});

export const PackPracticeSchema = z.object({
  kinds: z.array(z.enum(['essay', 'translation'])).default([]),
});

export const PackConfigSchemaV2 = z
  .object({
    schemaVersion: z.literal(2),
    id: z.string().min(1),
    version: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    /** Language of generated tasks and authored tests. */
    language: z.string().min(1),
    /** Single language of theory, metadata, and AI explanations. */
    theoryLanguage: z.string().min(1),
    tags: z.array(z.string().min(1)).default([]),
    groups: z.array(PackGroupSchema).min(1),
    levels: z.array(z.string().min(1)).default([]),
    catalog: z.array(PackCatalogEntrySchema).min(1),
    appearance: PackAppearanceSchema.default({ pattern: 'grid' }),
    prompts: PromptSetSchema.default(EMPTY_PROMPTS),
    generation: PackGenerationSchema.default({
      enabled: true,
      instructions: '',
      taskTypes: [...BASE_TASK_TYPES],
    }),
    practice: PackPracticeSchema.default({ kinds: [] }),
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

const PackConfigSchemaV1 = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().min(1),
    version: z.string().min(1),
    title: PackTextSchema,
    description: PackTextSchema,
    language: z.string().min(1),
    tags: z.array(z.string().min(1)).default([]),
    groups: z.array(PackGroupV1Schema).min(1),
    levels: z.array(z.string().min(1)).default([]),
    catalog: z.array(PackCatalogEntryV1Schema).min(1),
    prompts: PromptSetSchema.default(EMPTY_PROMPTS),
    generation: PackGenerationSchema.default({
      enabled: true,
      instructions: '',
      taskTypes: [...BASE_TASK_TYPES],
    }),
    modeSettings: PackModeSettingsSchema.optional(),
  })
  .transform((pack) => {
    const locales = new Set(pack.catalog.flatMap((entry) => Object.keys(entry.theory)));
    const locale = locales.has('ru-RU') ? 'ru-RU' : locales.has('en-US') ? 'en-US' : 'ru-RU';

    return PackConfigSchemaV2.parse({
      ...pack,
      schemaVersion: 2 as const,
      title: textFor(pack.title, locale),
      description: textFor(pack.description, locale),
      theoryLanguage: theoryLanguageFor(locale),
      groups: pack.groups.map((group) => ({
        id: group.id,
        title: group.title ? textFor(group.title, locale) : undefined,
        order: group.order,
      })),
      catalog: pack.catalog.map((entry) => ({
        ...entry,
        title: textFor(entry.title, locale),
        description: textFor(entry.description, locale),
        theory: entry.theory[locale] ?? Object.values(entry.theory)[0] ?? '',
      })),
    });
  });

export const PackConfigSchema = z.union([PackConfigSchemaV2, PackConfigSchemaV1]);

const ManifestPackV2Schema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  language: z.string().min(1),
  theoryLanguage: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  appearance: PackAppearanceSchema.default({ pattern: 'grid' }),
  packUrl: z.string().min(1),
});

const ManifestPackV1Schema = z
  .object({
    id: z.string().min(1),
    version: z.string().min(1),
    title: PackTextSchema,
    description: PackTextSchema,
    language: z.string().min(1),
    tags: z.array(z.string().min(1)).default([]),
    appearance: PackAppearanceSchema.default({ pattern: 'grid' }),
    packUrl: z.string().min(1),
  })
  .transform((entry) => {
    const locale = localeFor(entry.language);
    return {
      ...entry,
      title: textFor(entry.title, locale),
      description: textFor(entry.description, locale),
      theoryLanguage: entry.language,
    };
  });

export const ManifestPackSchema = z.union([ManifestPackV2Schema, ManifestPackV1Schema]);

export const ManifestSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  packs: z.array(ManifestPackSchema),
});

export const InstalledPackSchema = z
  .object({
    id: z.string().min(1),
    version: z.string().min(1),
    title: PackTextSchema,
    description: PackTextSchema,
    language: z.string().min(1),
    theoryLanguage: z.string().min(1).optional(),
    tags: z.array(z.string().min(1)),
    appearance: PackAppearanceSchema.optional(),
    sourceUrl: z.string().min(1),
    installedAt: z.string(),
    updatedAt: z.string(),
    config: PackConfigSchema,
    theory: z.record(z.string(), z.string()),
  })
  .transform((pack) => {
    const theoryLanguage = pack.theoryLanguage ?? pack.config.theoryLanguage;
    const locale = localeFor(theoryLanguage);

    return {
      ...pack,
      title: textFor(pack.title, locale),
      description: textFor(pack.description, locale),
      theoryLanguage,
      appearance: pack.appearance ?? pack.config.appearance,
    };
  });

export const TestOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const SingleChoiceTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('single-choice'),
  prompt: z.string().min(1),
  /** The sentence or question the task is about; prompt stays a short instruction. */
  sentence: z.string().min(1).optional(),
  options: z.array(TestOptionSchema).min(2),
  answer: z.string().min(1),
  explanation: z.string().optional(),
});

export const MultipleChoiceTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('multiple-choice'),
  prompt: z.string().min(1),
  /** The sentence or question the task is about; prompt stays a short instruction. */
  sentence: z.string().min(1).optional(),
  options: z.array(TestOptionSchema).min(2),
  answers: z.array(z.string().min(1)).min(1),
  explanation: z.string().optional(),
});

export const ShortAnswerTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('short-answer'),
  prompt: z.string().min(1),
  /** The sentence the task is about; prompt stays a short instruction. */
  sentence: z.string().min(1).optional(),
  accepted: z.array(z.string().min(1)).min(1),
  explanation: z.string().optional(),
});

const codeTaskCommon = {
  id: z.string().min(1),
  prompt: z.string().min(1),
  /** Language for highlighting the snippet and the expected answer. */
  language: z.string().min(1).default('text'),
  /** Optional snippet shown above the answer field. */
  snippet: z.string().min(1).optional(),
  accepted: z.array(z.string().min(1)).min(1),
  explanation: z.string().optional(),
};

export const CodeLineTaskSchema = z.object({
  ...codeTaskCommon,
  type: z.literal('code-line'),
});

export const CodeBlockTaskSchema = z.object({
  ...codeTaskCommon,
  type: z.literal('code-block'),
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

export const WordOrderTaskSchema = z.object({
  id: z.string().min(1),
  type: z.literal('word-order'),
  prompt: z.string().min(1),
  /** Shuffled tokens shown in the word bank; multi-word tokens are split by the view. */
  words: z.array(z.string().min(1)).min(2),
  accepted: z.array(z.string().min(1)).min(1),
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
  WordOrderTaskSchema,
  OpenResponseTaskSchema,
  CodeLineTaskSchema,
  CodeBlockTaskSchema,
]);

export const TestSetSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  version: z.string().min(1),
  mode: TestModeSchema.default('test'),
  /** Level requested for a generated set, so the UI can show what the tasks were calibrated for. */
  level: z.string().min(1).optional(),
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

export const ReviewRatingSchema = z.enum(['again', 'hard', 'good', 'easy']);

/**
 * A spaced-repetition review stored on the attempt that produced it. Only
 * counted reviews move the schedule; same-day extra practice keeps the rating
 * for history but leaves the interval alone.
 */
export const PackReviewSchema = z.object({
  rating: ReviewRatingSchema,
  ease: z.number().min(1.3).max(5),
  intervalDays: z.number().int().min(1),
  reps: z.number().int().min(0),
  dueAt: z.string(),
  reviewedAt: z.string(),
  counted: z.boolean().default(true),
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
  review: PackReviewSchema.optional(),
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
export type PackPractice = z.infer<typeof PackPracticeSchema>;
export type TestTaskType = z.infer<typeof TestTaskTypeSchema>;
export type TestTask = z.infer<typeof TestTaskSchema>;
export type TestSet = z.infer<typeof TestSetSchema>;
export type TaskAnswer = z.infer<typeof TaskAnswerSchema>;
export type TaskEvaluation = z.infer<typeof TaskEvaluationSchema>;
export type InstalledTestSet = z.infer<typeof InstalledTestSetSchema>;
export type PackAttempt = z.infer<typeof PackAttemptSchema>;
export type ReviewRating = z.infer<typeof ReviewRatingSchema>;
export type PackReview = z.infer<typeof PackReviewSchema>;
export type PackSection = PackCatalogEntry;
