import { z } from 'zod';

export const ProviderPresetSchema = z.enum(['openai', 'openrouter', 'groq', 'ollama', 'custom']);

export const ProviderPresetList = [
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
  },
  {
    id: 'groq',
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
  },
  {
    id: 'ollama',
    label: 'Ollama / LM Studio',
    baseUrl: 'http://localhost:11434/v1',
  },
  {
    id: 'custom',
    label: 'Custom',
    baseUrl: '',
  },
] as const;

export const FeedbackLanguageSchema = z.enum(['ru-RU', 'en-US']);

export const AppSettingsSchema = z.object({
  id: z.literal('app'),
  providerPreset: ProviderPresetSchema.default('openai'),
  baseUrl: z.string().default('https://api.openai.com/v1'),
  model: z.string().default(''),
  temperature: z.number().min(0).max(2).default(0.8),
  maxOutputTokens: z.number().int().min(256).max(32000).default(12000),
  supportsStructuredOutputs: z.boolean().default(true),
  rememberApiKey: z.boolean().default(false),
  feedbackLanguage: FeedbackLanguageSchema.default('ru-RU'),
  lastVerifiedAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ProviderPreset = z.infer<typeof ProviderPresetSchema>;
export type FeedbackLanguage = z.infer<typeof FeedbackLanguageSchema>;
export type AppSettings = z.infer<typeof AppSettingsSchema>;

export function createDefaultSettings(now = new Date().toISOString()): AppSettings {
  return {
    id: 'app',
    providerPreset: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: '',
    temperature: 0.8,
    maxOutputTokens: 12000,
    supportsStructuredOutputs: true,
    rememberApiKey: false,
    feedbackLanguage: 'ru-RU',
    lastVerifiedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function getProviderPreset(preset: ProviderPreset) {
  return ProviderPresetList.find((item) => item.id === preset) ?? ProviderPresetList[ProviderPresetList.length - 1];
}
