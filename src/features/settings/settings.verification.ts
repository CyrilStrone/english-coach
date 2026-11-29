import type { AppSettings } from './settings.schema';
import { isApiKeyRequired } from './settings.utils';

/** Changes here change the verified endpoint, so both checks must run again. */
function connectionSignature(settings: AppSettings) {
  return JSON.stringify({
    providerPreset: settings.providerPreset,
    baseUrl: settings.baseUrl,
    model: settings.model,
  });
}

/** Request options that do not change the provider or model. */
function optionsSignature(settings: AppSettings) {
  return JSON.stringify({
    temperature: settings.temperature,
    maxOutputTokens: settings.maxOutputTokens,
    supportsStructuredOutputs: settings.supportsStructuredOutputs,
  });
}

function preferencesSignature(settings: AppSettings) {
  return JSON.stringify({
    rememberApiKey: settings.rememberApiKey,
    feedbackLanguage: settings.feedbackLanguage,
  });
}

export interface SettingsSaveState {
  connectionDirty: boolean;
  optionsDirty: boolean;
  providerDirty: boolean;
  preferencesDirty: boolean;
  isDirty: boolean;
  /** The saved provider and model are still verified, so request options can be saved without new checks. */
  connectionVerified: boolean;
  canSaveProvider: boolean;
  canSavePreferences: boolean;
  canSave: boolean;
  isSavedVerified: boolean;
}

export function resolveSettingsSaveState(input: {
  form: AppSettings | null;
  live: AppSettings | null;
  apiKey: string;
  initialApiKey: string;
  apiUsable: boolean;
  modelVerified: boolean;
}): SettingsSaveState {
  const { form, live, apiKey, initialApiKey, apiUsable, modelVerified } = input;

  const connectionDirty = form
    ? !live || connectionSignature(form) !== connectionSignature(live) || apiKey !== initialApiKey
    : false;
  const optionsDirty = form && live ? optionsSignature(form) !== optionsSignature(live) : false;
  const providerDirty = connectionDirty || optionsDirty;
  const preferencesDirty = form && live ? preferencesSignature(form) !== preferencesSignature(live) : false;
  const isDirty = providerDirty || preferencesDirty;
  const connectionVerified = Boolean(
    !connectionDirty && live?.lastVerifiedAt && (!isApiKeyRequired(live) || Boolean(apiKey.trim())),
  );

  const canSaveProvider = Boolean(
    providerDirty && form?.model.trim() && (connectionVerified || (apiUsable && modelVerified)),
  );
  const canSavePreferences = Boolean(!providerDirty && preferencesDirty && live?.lastVerifiedAt);

  return {
    canSave: canSaveProvider || canSavePreferences,
    canSavePreferences,
    canSaveProvider,
    connectionDirty,
    connectionVerified,
    isDirty,
    isSavedVerified: Boolean(!isDirty && live?.model && live.lastVerifiedAt),
    optionsDirty,
    preferencesDirty,
    providerDirty,
  };
}
