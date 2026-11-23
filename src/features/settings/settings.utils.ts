import type { AiProviderConfig } from '@local/features/ai/ai.client';

import { type AppSettings, getProviderPreset, type ProviderPreset } from './settings.schema';

export function isLocalBaseUrl(value: string) {
  try {
    const url = new URL(value);
    return ['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}

export function isApiKeyRequired(settings: Pick<AppSettings, 'baseUrl'>) {
  return !isLocalBaseUrl(settings.baseUrl);
}

export function toProviderConfig(settings: AppSettings): AiProviderConfig {
  return {
    baseUrl: settings.baseUrl,
    model: settings.model,
    temperature: settings.temperature,
    maxOutputTokens: settings.maxOutputTokens,
    supportsStructuredOutputs: settings.supportsStructuredOutputs,
    providerLabel: getProviderPreset(settings.providerPreset).label,
  };
}

export function presetValues(preset: ProviderPreset) {
  return getProviderPreset(preset);
}
