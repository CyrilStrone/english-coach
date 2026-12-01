import { PageHeader } from '@local/components/page-header';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@local/components/ui/alert-dialog';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
import { Input } from '@local/components/ui/input';
import { Label } from '@local/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { Separator } from '@local/components/ui/separator';
import { Switch } from '@local/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@local/components/ui/tabs';
import { usePWA } from '@local/contexts/context-pwa';
import { listProviderModels, testProviderConnection } from '@local/features/ai/ai.client';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { ModelCombobox } from '@local/features/ai/model-combobox';
import { AppearanceSettings } from '@local/features/appearance/appearance-settings';
import { readUiPreferences, writeUiPreferences } from '@local/features/preferences/preferences.storage';
import {
  type AppSettings,
  createDefaultSettings,
  getProviderPreset,
  type ProviderPreset,
  ProviderPresetList,
} from '@local/features/settings/settings.schema';
import { isApiKeyRequired, presetValues, toProviderConfig } from '@local/features/settings/settings.utils';
import { resolveSettingsSaveState } from '@local/features/settings/settings.verification';
import { clearApiKey, readApiKey, saveApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { SyncSettings } from '@local/features/sync/sync-settings';
import { formatBytes, formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link } from '@tanstack/react-router';
import {
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WandSparkles,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

type BusyState = 'idle' | 'saving' | 'clearing';

type ApiState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'verified'; count: number }
  | { status: 'unsupported'; detail?: string }
  | { status: 'error'; code: AiErrorCode; detail?: string };

type ModelState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'verified'; latency: number }
  | { status: 'error'; code: AiErrorCode; detail?: string };

function errorCode(error: unknown) {
  return asAiErrorCode(error instanceof AiServiceError ? error.code : 'unknown');
}

export function PageSettings() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'ai' });
  const { t: tSettings } = useTranslation('translation', { keyPrefix: 'settings' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tAiErrors } = useTranslation('translation', { keyPrefix: 'ai.errors' });
  const { t: tPwa } = useTranslation('translation', { keyPrefix: 'pwa' });
  const { settings: settingsCollection, packs, packTestSets, packAttempts } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings: settingsCollection }));
  const liveSettings = settingsRows?.find((row) => row.id === 'app') ?? null;

  const initialKeyRef = useRef(readApiKey());
  const [form, setForm] = useState<AppSettings | null>(liveSettings);
  const [apiKey, setApiKey] = useState(initialKeyRef.current);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<BusyState>('idle');
  const [models, setModels] = useState<string[]>([]);
  const [apiState, setApiState] = useState<ApiState>({ status: 'idle' });
  const [modelState, setModelState] = useState<ModelState>({ status: 'idle' });
  const [storageSize, setStorageSize] = useState<number | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [uiPreferences, setUiPreferences] = useState(readUiPreferences);
  const pwa = usePWA(['resetAppCache']);

  useEffect(() => {
    if (!form && liveSettings) setForm(liveSettings);
  }, [form, liveSettings]);

  const refreshStorageInfo = useCallback(async () => {
    if (!navigator.storage?.estimate) return;
    const estimate = await navigator.storage.estimate();
    setStorageSize(estimate.usage ?? null);
  }, []);

  useEffect(() => {
    void refreshStorageInfo();
  }, [refreshStorageInfo]);

  const apiUsable = apiState.status === 'verified' || apiState.status === 'unsupported';
  const saveState = resolveSettingsSaveState({
    apiKey,
    apiUsable,
    form,
    initialApiKey: initialKeyRef.current,
    live: liveSettings,
    modelVerified: modelState.status === 'verified',
  });
  const { canSave, connectionDirty, connectionVerified, isDirty, isSavedVerified } = saveState;

  const resetVerification = (options?: { clearModel?: boolean }) => {
    setApiState({ status: 'idle' });
    setModelState({ status: 'idle' });
    setModels([]);
    if (options?.clearModel) {
      setForm((current) => (current ? { ...current, model: '' } : current));
    }
  };

  const patchConnection = (values: Partial<AppSettings>, clearModel = false) => {
    setForm((current) => {
      if (!current) return current;
      return { ...current, ...values, ...(clearModel ? { model: '' } : {}) };
    });
    resetVerification();
  };

  const patchModel = (model: string) => {
    setForm((current) => (current ? { ...current, model } : current));
    setModelState({ status: 'idle' });
  };

  const patchOptions = (values: Partial<AppSettings>) => {
    // Temperature, token budget and structured output flags do not change the provider or model.
    setForm((current) => (current ? { ...current, ...values } : current));
  };

  const patchPreferences = (values: Partial<AppSettings>) => {
    setForm((current) => (current ? { ...current, ...values } : current));
  };

  const setGenerationOverlay = (value: boolean) => {
    setUiPreferences(writeUiPreferences({ generationOverlay: value }));
  };

  const handlePresetChange = (preset: ProviderPreset) => {
    const values = presetValues(preset);
    patchConnection({ providerPreset: preset, baseUrl: values.baseUrl }, true);
  };

  const handleApiKeyChange = (value: string) => {
    setApiKey(value);
    setApiState({ status: 'idle' });
    setModelState({ status: 'idle' });
    setModels([]);
  };

  const validateApi = () => {
    if (!form?.baseUrl.trim()) {
      throw new AiServiceError('missing_config', 'Base URL is required');
    }
    try {
      new URL(form.baseUrl);
    } catch {
      throw new AiServiceError('missing_config', 'Base URL is invalid');
    }
    if (isApiKeyRequired(form) && !apiKey.trim()) {
      throw new AiServiceError('missing_config', 'API key is required for this provider');
    }
  };

  const handleCheckApi = async () => {
    if (!form) return;

    try {
      validateApi();
      setApiState({ status: 'checking' });
      setModelState({ status: 'idle' });
      setModels([]);

      const result = await listProviderModels(
        toProviderConfig({ ...form, model: form.model.trim() || 'unused-model' }),
        apiKey,
      );

      setModels(result);
      setApiState({ status: 'verified', count: result.length });
      toast.success(t('connection.apiVerifiedCount', { count: result.length }));
    } catch (error) {
      const code = errorCode(error);

      if (error instanceof AiServiceError && error.code === 'not_found') {
        setApiState({ status: 'unsupported', detail: error.message });
        toast.warning(t('connection.apiUnsupported'));
        return;
      }

      setApiState({
        status: 'error',
        code,
        detail: error instanceof Error ? error.message : String(error),
      });
      toast.error(t('connection.apiFailed'), { description: tAiErrors(code) });
    }
  };

  const handleTestModel = async () => {
    if (!form) return;

    if (!apiUsable) {
      toast.error(t('connection.apiFirst'));
      return;
    }
    if (!form.model.trim()) {
      toast.error(t('connection.modelFirst'));
      return;
    }

    try {
      setModelState({ status: 'testing' });
      const result = await testProviderConnection({
        config: toProviderConfig({ ...form, model: form.model.trim() }),
        apiKey,
        system: 'You are a connection test.',
        prompt: 'Reply with exactly: OK',
      });
      setModelState({ status: 'verified', latency: result.latencyMs });
      toast.success(t('connection.modelVerified'), {
        description: t('connection.latency', { ms: result.latencyMs }),
      });
    } catch (error) {
      const code = errorCode(error);
      setModelState({
        status: 'error',
        code,
        detail: error instanceof Error ? error.message : String(error),
      });
      toast.error(t('connection.modelFailed'), { description: tAiErrors(code) });
    }
  };

  const handleSave = async () => {
    if (!form) return;

    if (!canSave) {
      toast.error(t('connection.requirements'));
      return;
    }

    try {
      setBusy('saving');
      const now = new Date().toISOString();
      const next: AppSettings = {
        ...form,
        baseUrl: form.baseUrl.trim().replace(/\/+$/, ''),
        model: form.model.trim(),
        lastVerifiedAt: connectionDirty ? now : (liveSettings?.lastVerifiedAt ?? now),
        updatedAt: now,
      };

      saveApiKey(apiKey, next.rememberApiKey);
      const existing = settingsCollection.get('app');
      if (existing) {
        const transaction = settingsCollection.update('app', (draft) => {
          Object.assign(draft, next);
        });
        await transaction.when('settled');
      } else {
        const transaction = settingsCollection.insert(next);
        await transaction.when('settled');
      }

      initialKeyRef.current = apiKey;
      setForm(next);
      toast.success(tCommon('saved'), { description: t('connection.savedVerified') });
    } catch (error) {
      const code = errorCode(error);
      toast.error(tCommon('error'), { description: tAiErrors(code) });
    } finally {
      setBusy('idle');
    }
  };

  const handleExport = async () => {
    try {
      const [packsData, packTestSetsData, packAttemptsData] = await Promise.all([
        packs.utils.exportData(),
        packTestSets.utils.exportData(),
        packAttempts.utils.exportData(),
      ]);
      const payload = {
        app: 'openstudia',
        version: 3,
        exportedAt: new Date().toISOString(),
        settings: form ? { ...form, apiKey: undefined } : null,
        packs: packsData,
        packTestSets: packTestSetsData,
        packAttempts: packAttemptsData,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `openstudia-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(t('data.exported'));
    } catch (error) {
      toast.error(tCommon('error'), { description: error instanceof Error ? error.message : String(error) });
    }
  };

  const handleClear = async () => {
    try {
      setBusy('clearing');
      await Promise.all([
        packs.utils.clearObjectStore(),
        packTestSets.utils.clearObjectStore(),
        packAttempts.utils.clearObjectStore(),
      ]);
      settingsCollection.utils.clearStorage();
      window.localStorage.removeItem('english-coach:settings:v1');
      clearApiKey();
      const next = createDefaultSettings();
      const transaction = settingsCollection.insert(next);
      await transaction.when('settled');
      setForm(next);
      setApiKey('');
      initialKeyRef.current = '';
      setModels([]);
      setApiState({ status: 'idle' });
      setModelState({ status: 'idle' });
      await refreshStorageInfo();
      toast.success(t('data.cleared'));
    } catch (error) {
      toast.error(tCommon('error'), { description: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy('idle');
    }
  };

  if (!form) {
    return <div className='py-16 text-center text-sm text-muted-foreground'>{tCommon('loading')}</div>;
  }

  const preset = getProviderPreset(form.providerPreset);
  const isBusy = busy !== 'idle' || apiState.status === 'checking' || modelState.status === 'testing';
  let saveHint: string;

  if (!isDirty) {
    saveHint = isSavedVerified ? t('connection.savedVerified') : t('connection.noChanges');
  } else if (!connectionDirty) {
    saveHint = connectionVerified ? t('connection.changed') : t('connection.apiFirst');
  } else if (!apiUsable) {
    saveHint = t('connection.apiFirst');
  } else if (!form.model.trim()) {
    saveHint = t('connection.modelFirst');
  } else if (modelState.status !== 'verified') {
    saveHint = t('connection.modelTestFirst');
  } else {
    saveHint = t('connection.changed');
  }

  return (
    <div className='space-y-8'>
      <PageHeader description={tSettings('subtitle')} title={tSettings('title')} />

      <Tabs className='gap-6' defaultValue='ai'>
        <TabsList className='grid h-auto w-full grid-cols-2 gap-1 p-1 sm:w-auto sm:grid-cols-4'>
          <TabsTrigger className='h-8' value='ai'>
            {tSettings('tabs.ai')}
          </TabsTrigger>
          <TabsTrigger className='h-8' value='sync'>
            {tSettings('tabs.sync')}
          </TabsTrigger>
          <TabsTrigger className='h-8' value='data'>
            {tSettings('tabs.data')}
          </TabsTrigger>
          <TabsTrigger className='h-8' value='appearance'>
            {tSettings('tabs.appearance')}
          </TabsTrigger>
        </TabsList>

        <TabsContent forceMount value='ai'>
          <div className='grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
            <div className='min-w-0 space-y-6'>
              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2'>
                    <WandSparkles className='size-4 text-primary' />
                    {t('provider.title')}
                  </CardTitle>
                  <CardDescription>{t('provider.description')}</CardDescription>
                  <p className='mt-2 rounded-lg bg-muted/50 px-3 py-2 text-xs leading-5 text-muted-foreground'>
                    {t('connection.flowHint')}
                  </p>
                </CardHeader>
                <CardContent className='space-y-5'>
                  <div className='space-y-2'>
                    <Label htmlFor='provider-preset'>{t('provider.preset')}</Label>
                    <Select
                      onValueChange={(value) => handlePresetChange(value as ProviderPreset)}
                      value={form.providerPreset}
                    >
                      <SelectTrigger id='provider-preset'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ProviderPresetList.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className='space-y-2'>
                    <Label htmlFor='provider-base-url'>{t('provider.baseUrl')}</Label>
                    <Input
                      autoComplete='off'
                      id='provider-base-url'
                      onChange={(event) => patchConnection({ baseUrl: event.target.value }, true)}
                      placeholder={t('provider.baseUrlPlaceholder')}
                      spellCheck={false}
                      value={form.baseUrl}
                    />
                  </div>

                  <div className='space-y-2'>
                    <Label htmlFor='provider-api-key'>{t('provider.apiKey')}</Label>
                    <div className='relative'>
                      <KeyRound className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
                      <Input
                        autoComplete='off'
                        className='pr-11 pl-9 font-mono'
                        id='provider-api-key'
                        onChange={(event) => handleApiKeyChange(event.target.value)}
                        placeholder={t('provider.apiKeyPlaceholder')}
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                      />
                      <Button
                        aria-label={t('provider.showKey')}
                        className='absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground'
                        onClick={() => setShowKey((value) => !value)}
                        size='icon-sm'
                        type='button'
                        variant='ghost'
                      >
                        {showKey ? <EyeOff /> : <Eye />}
                      </Button>
                    </div>
                    <p className='text-xs text-muted-foreground'>{t('provider.apiKeyHint')}</p>
                  </div>

                  <div className='flex items-start justify-between gap-4 rounded-xl border bg-muted/40 p-4'>
                    <div className='space-y-0.5'>
                      <Label htmlFor='remember-key'>{t('provider.rememberKey')}</Label>
                      <p className='text-xs text-muted-foreground'>{t('provider.rememberKeyHint')}</p>
                    </div>
                    <Switch
                      checked={form.rememberApiKey}
                      id='remember-key'
                      onCheckedChange={(value) => patchPreferences({ rememberApiKey: value })}
                    />
                  </div>

                  <div className='rounded-xl border bg-background/50 p-4'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <p className='flex items-center gap-2 text-sm font-medium'>
                        <span className='flex size-5 items-center justify-center rounded-full bg-primary/10 text-[11px] text-primary'>
                          1
                        </span>
                        {t('connection.stepApi')}
                      </p>
                      {apiState.status === 'verified' && (
                        <Badge variant='success'>
                          <CheckCircle2 className='size-3' />
                          {t('connection.apiVerified')}
                        </Badge>
                      )}
                      {apiState.status === 'error' && (
                        <Badge variant='destructive'>
                          <CircleAlert className='size-3' />
                          {t('connection.apiFailed')}
                        </Badge>
                      )}
                    </div>

                    <div className='mt-3 flex flex-wrap items-center gap-2'>
                      <Button
                        disabled={isBusy || !form.baseUrl.trim() || (isApiKeyRequired(form) && !apiKey.trim())}
                        onClick={handleCheckApi}
                        variant='outline'
                      >
                        {apiState.status === 'checking' ? <LoaderCircle className='animate-spin' /> : <WandSparkles />}
                        {apiState.status === 'checking' ? t('connection.checkingApi') : t('connection.checkApi')}
                      </Button>
                      {apiState.status === 'verified' && (
                        <span className='text-xs text-muted-foreground'>
                          {t('connection.apiVerifiedCount', { count: apiState.count })}
                        </span>
                      )}
                    </div>

                    {apiState.status === 'unsupported' && (
                      <p className='mt-2 text-xs leading-5 text-warning'>{t('connection.apiUnsupported')}</p>
                    )}
                    {apiState.status === 'error' && (
                      <div className='mt-2 text-xs text-destructive'>
                        <p>{tAiErrors(apiState.code)}</p>
                        {apiState.detail && (
                          <p className='mt-1 line-clamp-2 font-mono text-[11px] opacity-75'>{apiState.detail}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <Collapsible onOpenChange={setAdvancedOpen} open={advancedOpen}>
                    <CollapsibleTrigger asChild>
                      <Button className='w-full justify-between' type='button' variant='ghost'>
                        {t('advanced.title')}
                        <ChevronDown
                          className={advancedOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
                        />
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className='space-y-5 pt-4'>
                      <div className='grid gap-4 sm:grid-cols-2'>
                        <div className='space-y-2'>
                          <Label htmlFor='provider-temperature'>{t('advanced.temperature')}</Label>
                          <Input
                            id='provider-temperature'
                            max={2}
                            min={0}
                            onChange={(event) => patchOptions({ temperature: Number(event.target.value) })}
                            step={0.1}
                            type='number'
                            value={form.temperature}
                          />
                        </div>
                        <div className='space-y-2'>
                          <Label htmlFor='provider-max-tokens'>{t('advanced.maxTokens')}</Label>
                          <Input
                            id='provider-max-tokens'
                            max={32000}
                            min={256}
                            onChange={(event) => patchOptions({ maxOutputTokens: Number(event.target.value) })}
                            step={256}
                            type='number'
                            value={form.maxOutputTokens}
                          />
                          <p className='text-xs leading-5 text-muted-foreground'>{t('advanced.maxTokensHint')}</p>
                        </div>
                      </div>
                      <div className='flex items-start justify-between gap-4 rounded-xl border p-4'>
                        <div className='space-y-0.5'>
                          <Label htmlFor='structured-outputs'>{t('advanced.structuredOutputs')}</Label>
                          <p className='text-xs text-muted-foreground'>{t('advanced.structuredOutputsHint')}</p>
                        </div>
                        <Switch
                          checked={form.supportsStructuredOutputs}
                          id='structured-outputs'
                          onCheckedChange={(value) => patchOptions({ supportsStructuredOutputs: value })}
                        />
                      </div>
                      <p className='text-xs leading-5 text-muted-foreground'>{t('advanced.noReverify')}</p>
                    </CollapsibleContent>
                  </Collapsible>

                  <div className='rounded-xl border bg-background/50 p-4'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <p className='flex items-center gap-2 text-sm font-medium'>
                        <span className='flex size-5 items-center justify-center rounded-full bg-primary/10 text-[11px] text-primary'>
                          2
                        </span>
                        {t('connection.stepModel')}
                      </p>
                      {modelState.status === 'verified' && (
                        <Badge variant='success'>
                          <CheckCircle2 className='size-3' />
                          {t('connection.modelVerified')}
                        </Badge>
                      )}
                      {modelState.status === 'error' && (
                        <Badge variant='destructive'>
                          <CircleAlert className='size-3' />
                          {t('connection.modelFailed')}
                        </Badge>
                      )}
                    </div>

                    <div className='mt-4 space-y-2'>
                      <Label htmlFor='provider-model'>{t('provider.model')}</Label>
                      <ModelCombobox
                        disabled={!apiUsable || isBusy}
                        id='provider-model'
                        models={models}
                        onChange={patchModel}
                        placeholder={t('provider.modelPlaceholderReady')}
                        value={form.model}
                      />
                      {!apiUsable && (
                        <p className='flex items-center gap-1 text-xs text-muted-foreground'>
                          <LockKeyhole className='size-3' />
                          {t('provider.modelLocked')}
                        </p>
                      )}
                    </div>

                    <div className='mt-3 flex flex-wrap items-center gap-2'>
                      <Button
                        disabled={isBusy || !apiUsable || !form.model.trim()}
                        onClick={handleTestModel}
                        variant='outline'
                      >
                        {modelState.status === 'testing' ? <LoaderCircle className='animate-spin' /> : <ShieldCheck />}
                        {modelState.status === 'testing' ? t('connection.checkingModel') : t('connection.checkModel')}
                      </Button>
                      {modelState.status === 'verified' && (
                        <span className='text-xs text-success'>
                          {t('connection.latency', { ms: modelState.latency })}
                        </span>
                      )}
                    </div>

                    {modelState.status === 'error' && (
                      <div className='mt-2 text-xs text-destructive'>
                        <p>{tAiErrors(modelState.code)}</p>
                        {modelState.detail && (
                          <p className='mt-1 line-clamp-2 font-mono text-[11px] opacity-75'>{modelState.detail}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <Separator />

                  <div className='flex flex-wrap items-center gap-2'>
                    <Button disabled={!canSave || isBusy} onClick={handleSave}>
                      {busy === 'saving' ? <LoaderCircle className='animate-spin' /> : null}
                      {isSavedVerified && !isDirty ? t('connection.savedVerified') : tCommon('save')}
                    </Button>
                    {!canSave && !isSavedVerified && <span className='text-xs text-muted-foreground'>{saveHint}</span>}
                    {isSavedVerified && liveSettings?.lastVerifiedAt && (
                      <span className='text-xs text-success'>
                        {t('connection.savedAt', {
                          date: formatDate(liveSettings.lastVerifiedAt, i18n.language, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }),
                        })}
                      </span>
                    )}
                    <span className='ml-auto text-xs text-muted-foreground'>{preset.label}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2'>
                    <LoaderCircle className='size-4 text-primary' />
                    {t('generation.title')}
                  </CardTitle>
                  <CardDescription>{t('generation.description')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className='flex items-start justify-between gap-4 rounded-xl border p-4'>
                    <div className='space-y-0.5'>
                      <Label htmlFor='generation-overlay'>{t('generation.overlay')}</Label>
                      <p className='text-xs leading-5 text-muted-foreground'>{t('generation.overlayHint')}</p>
                    </div>
                    <Switch
                      checked={uiPreferences.generationOverlay}
                      id='generation-overlay'
                      onCheckedChange={setGenerationOverlay}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className='space-y-6 lg:sticky lg:top-8 lg:self-start'>
              <Card className='border-warning/30 bg-warning/5'>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2 text-warning'>
                    <ShieldAlert className='size-4' />
                    {t('security.title')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className='text-sm leading-6 text-muted-foreground'>{t('security.text')}</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent forceMount value='sync'>
          <SyncSettings />
        </TabsContent>

        <TabsContent forceMount value='data'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Database className='size-4 text-primary' />
                {t('data.title')}
              </CardTitle>
              <CardDescription>{t('data.description')}</CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='rounded-xl border bg-muted/30 p-3 text-sm'>
                {t('data.used', { size: formatBytes(storageSize ?? 0) })}
              </div>
              <div className='grid gap-3 sm:grid-cols-2'>
                <Button className='w-full justify-start' onClick={() => void handleExport()} variant='outline'>
                  <Download />
                  {t('data.export')}
                </Button>
                <Button
                  className='w-full justify-start'
                  onClick={() => {
                    pwa.resetAppCache();
                    toast.success(tPwa('cacheReset'));
                  }}
                  variant='outline'
                >
                  <RefreshCw />
                  {tPwa('resetCache')}
                </Button>
              </div>

              <Button asChild className='w-full justify-start' variant='outline'>
                <Link to='/task-types'>
                  <ListChecks />
                  {t('data.taskTypes')}
                </Link>
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button className='w-full justify-start text-destructive' variant='outline'>
                    <Trash2 />
                    {t('data.clear')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('data.clearTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>{t('data.clearDescription')}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
                    <AlertDialogAction
                      className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
                      disabled={busy === 'clearing'}
                      onClick={() => void handleClear()}
                    >
                      {busy === 'clearing' ? <LoaderCircle className='animate-spin' /> : <Trash2 />}
                      {t('data.clear')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent forceMount value='appearance'>
          <AppearanceSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
