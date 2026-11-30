import { describe, expect, it } from 'vitest';

import { type AppSettings, createDefaultSettings } from './settings.schema';
import { resolveSettingsSaveState } from './settings.verification';

const verified: AppSettings = {
  ...createDefaultSettings('2026-01-01T00:00:00.000Z'),
  providerPreset: 'custom',
  baseUrl: 'https://api.example.com/v1',
  model: 'test-model',
  lastVerifiedAt: '2026-01-01T00:00:00.000Z',
};

function resolve(input: {
  form: AppSettings | null;
  live: AppSettings | null;
  apiKey?: string;
  initialApiKey?: string;
  apiUsable?: boolean;
  modelVerified?: boolean;
}) {
  return resolveSettingsSaveState({
    apiKey: input.apiKey ?? 'sk-test',
    apiUsable: input.apiUsable ?? false,
    form: input.form,
    initialApiKey: input.initialApiKey ?? 'sk-test',
    live: input.live,
    modelVerified: input.modelVerified ?? false,
  });
}

describe('settings verification', () => {
  it('saves request options without new checks when the provider is already verified', () => {
    const state = resolve({ form: { ...verified, maxOutputTokens: 16000 }, live: verified });

    expect(state.connectionDirty).toBe(false);
    expect(state.optionsDirty).toBe(true);
    expect(state.canSave).toBe(true);
  });

  it('requires both checks after the base URL changes', () => {
    const changed = { ...verified, baseUrl: 'https://other.example.com/v1' };

    expect(resolve({ form: changed, live: verified }).canSave).toBe(false);
    expect(resolve({ form: changed, live: verified, apiUsable: true }).canSave).toBe(false);
    expect(resolve({ form: changed, live: verified, apiUsable: true, modelVerified: true }).canSave).toBe(true);
  });

  it('requires checks after the API key or model changes', () => {
    expect(resolve({ form: verified, live: verified, apiKey: 'sk-other' }).connectionDirty).toBe(true);
    expect(resolve({ form: { ...verified, model: 'other-model' }, live: verified, apiUsable: true }).canSave).toBe(
      false,
    );
  });

  it('does not save options when the stored config has no verification', () => {
    const unverified = { ...verified, lastVerifiedAt: null };
    const state = resolve({ form: { ...unverified, maxOutputTokens: 16000 }, live: unverified });

    expect(state.canSave).toBe(false);
  });

  it('does not save options when the required API key is missing', () => {
    const state = resolve({
      form: { ...verified, maxOutputTokens: 16000 },
      live: verified,
      apiKey: '',
      initialApiKey: '',
    });

    expect(state.connectionVerified).toBe(false);
    expect(state.canSave).toBe(false);
  });

  it('requires checks for a brand-new configuration', () => {
    expect(resolve({ form: verified, live: null }).canSave).toBe(false);
    expect(resolve({ form: verified, live: null, apiUsable: true, modelVerified: true }).canSave).toBe(true);
  });

  it('saves preferences only when the saved provider is verified', () => {
    const changed = { ...verified, rememberApiKey: !verified.rememberApiKey };

    expect(resolve({ form: changed, live: verified }).canSave).toBe(true);
    expect(resolve({ form: changed, live: { ...verified, lastVerifiedAt: null } }).canSave).toBe(false);
  });
});
