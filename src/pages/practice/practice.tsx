import { AiErrorNotice } from '@local/components/ai-error-notice';
import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { Label } from '@local/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@local/components/ui/tabs';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { GenerationOverlay } from '@local/features/ai/generation-overlay';
import {
  type PracticeDirection,
  type PracticeKind,
  type PracticeSession,
  PracticeSessionSchema,
} from '@local/features/practice/practice.schema';
import { generatePractice, suggestPracticeTopic } from '@local/features/practice/practice-ai';
import { readUiPreferences } from '@local/features/preferences/preferences.storage';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { readSyncPreferences } from '@local/features/sync/sync.storage';
import { cn, formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate } from '@tanstack/react-router';
import { Check, LoaderCircle, PenLine, Trash2, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

export function PagePractice() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'practicePage' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { activePack } = useSubject();
  const { practiceSessions, settings } = useStorage();
  const { data: sessionRows } = useLiveQuery((q) => q.from({ session: practiceSessions }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const navigate = useNavigate();
  const [kind, setKind] = useState<PracticeKind>('essay');
  const [selected, setSelected] = useState<string[]>([]);
  const [level, setLevel] = useState('');
  const [direction, setDirection] = useState<PracticeDirection>('ru-en');
  const [topic, setTopic] = useState('');
  const [minWords, setMinWords] = useState('150');
  const [sentenceCount, setSentenceCount] = useState('5');
  const [generating, setGenerating] = useState(false);
  const [suggestingTopic, setSuggestingTopic] = useState(false);
  const [topicError, setTopicError] = useState<AiErrorCode | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [overlayClosed, setOverlayClosed] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(false);

  const appSettings = settingsRows?.find((row) => row.id === 'app');
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  if (!activePack) return null;

  const availableKinds = activePack.config.practice?.kinds ?? [];
  if (availableKinds.length === 0) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('notAvailable')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/catalog'>{t('toCatalog')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const effectiveKind = availableKinds.includes(kind) ? kind : availableKinds[0];

  const levels =
    activePack.config.levels.length > 0 ? activePack.config.levels : activePack.config.groups.map((g) => g.id);
  const selectedLevel = level || levels[0] || activePack.config.groups[0]?.id || 'A1';
  const groupOrder = new Map([...activePack.config.groups].sort((a, b) => a.order - b.order).map((g, i) => [g.id, i]));
  const entries = [...activePack.config.catalog].sort((a, b) => {
    const group = (groupOrder.get(a.group) ?? 0) - (groupOrder.get(b.group) ?? 0);
    return group || a.order - b.order || a.title.localeCompare(b.title, 'ru');
  });
  const sessions = (sessionRows ?? [])
    .filter((row) => row.packId === activePack.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const toggleEntry = (entryId: string) => {
    setSelected((current) => {
      if (current.includes(entryId)) return current.filter((id) => id !== entryId);
      return [...current, entryId];
    });
  };

  const suggestTopic = async () => {
    if (!providerReady || !appSettings || suggestingTopic) return;

    const entriesById = new Map(activePack.config.catalog.map((entry) => [entry.id, entry]));
    const chosen = selected.map((id) => entriesById.get(id)).filter((entry) => entry !== undefined);

    setSuggestingTopic(true);
    setTopicError(null);
    try {
      const value = await suggestPracticeTopic({
        apiKey,
        config: toProviderConfig(appSettings),
        entries: chosen,
        explanationLanguage: activePack.config.theoryLanguage,
        kind: effectiveKind,
        level: selectedLevel,
        pack: activePack,
      });
      setTopic(value);
    } catch (reason) {
      setTopicError(asAiErrorCode(reason instanceof AiServiceError ? reason.code : 'unknown'));
    } finally {
      setSuggestingTopic(false);
    }
  };

  const generate = async () => {
    if (!providerReady || !appSettings) return;

    const entriesById = new Map(activePack.config.catalog.map((entry) => [entry.id, entry]));
    const chosen = selected.map((id) => entriesById.get(id)).filter((entry) => entry !== undefined);

    setGenerating(true);
    setError(null);
    setOverlayEnabled(readUiPreferences().generationOverlay);
    setOverlayClosed(false);

    try {
      const draft = await generatePractice({
        topic: topic.trim() || undefined,
        apiKey,
        config: toProviderConfig(appSettings),
        direction: effectiveKind === 'translation' ? direction : undefined,
        entries: chosen,
        explanationLanguage: activePack.config.theoryLanguage,
        kind: effectiveKind,
        level: selectedLevel,
        minWords: Math.max(40, Math.min(500, Number(minWords) || 150)),
        pack: activePack,
        sentenceCount: Math.max(3, Math.min(10, Number(sentenceCount) || 5)),
        taskLanguage: activePack.config.language,
      });

      const now = new Date().toISOString();
      const session = PracticeSessionSchema.parse({
        topic: topic.trim() || undefined,
        answer: '',
        createdAt: now,
        direction: effectiveKind === 'translation' ? direction : undefined,
        entryIds: selected,
        id: crypto.randomUUID(),
        kind: effectiveKind,
        level: selectedLevel,
        minWords: effectiveKind === 'essay' ? Math.max(40, Math.min(500, Number(minWords) || 150)) : 0,
        packId: activePack.id,
        prompt: draft.prompt,
        reference: draft.reference,
        rubric: draft.rubric,
        source: draft.source,
        title: draft.title,
        updatedAt: now,
      });

      await practiceSessions.insert(session).when('settled');
      void navigate({ params: { sessionId: session.id }, to: '/practice/$sessionId' });
    } catch (reason) {
      setError(asAiErrorCode(reason instanceof AiServiceError ? reason.code : 'unknown'));
      if (readSyncPreferences().notifications) {
        toast.error(tCommon('error'), {
          description: reason instanceof Error ? reason.message : String(reason),
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  const deleteSession = async (session: PracticeSession) => {
    await practiceSessions.delete([session.id]).when('settled');
  };

  const blocked = !providerReady || generating;

  return (
    <div className='space-y-6'>
      <PageHeader description={t('subtitle')} eyebrow={activePack.title} title={t('title')} />

      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
        <Card className='min-w-0'>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <PenLine className='size-4 text-primary' />
              {t('setupTitle')}
            </CardTitle>
            <CardDescription>{t('setupHint')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-5'>
            <Tabs onValueChange={(value) => setKind(value as PracticeKind)} value={effectiveKind}>
              <TabsList className={cn('grid w-full', availableKinds.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                {availableKinds.map((item) => (
                  <TabsTrigger key={item} value={item}>
                    {t(`kinds.${item}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className='space-y-2'>
              <Label>{t('topics')}</Label>
              <p className='text-xs leading-5 text-muted-foreground'>{t('topicsHint')}</p>
              <div className='max-h-72 space-y-1 overflow-y-auto rounded-xl border p-2'>
                {entries.map((entry) => {
                  const active = selected.includes(entry.id);

                  return (
                    <button
                      aria-pressed={active}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                        active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50',
                      )}
                      key={entry.id}
                      onClick={() => toggleEntry(entry.id)}
                      type='button'
                    >
                      <span
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center rounded border',
                          active ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                        )}
                      >
                        {active && <Check className='size-3' />}
                      </span>
                      <span className='min-w-0 flex-1 truncate'>{entry.title}</span>
                      <Badge variant='outline'>{entry.group}</Badge>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className='space-y-2'>
              <Label htmlFor='practice-topic'>{t('topic')}</Label>
              <div className='flex gap-2'>
                <Input
                  autoComplete='off'
                  id='practice-topic'
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder={t('topicPlaceholder')}
                  value={topic}
                />
                <Button
                  aria-label={t('suggestTopic')}
                  disabled={suggestingTopic || generating || !providerReady}
                  onClick={() => void suggestTopic()}
                  type='button'
                  variant='outline'
                >
                  {suggestingTopic ? <LoaderCircle className='animate-spin' /> : <WandSparkles />}
                  <span className='hidden sm:inline'>{t('suggestTopic')}</span>
                </Button>
              </div>
              <p className='text-xs leading-5 text-muted-foreground'>{t('topicHint')}</p>
              {topicError && <AiErrorNotice code={topicError} />}
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='practice-level'>{t('level')}</Label>
                <Select onValueChange={setLevel} value={selectedLevel}>
                  <SelectTrigger id='practice-level'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {levels.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {effectiveKind === 'essay' ? (
                <div className='space-y-2'>
                  <Label htmlFor='practice-words'>{t('essayLength')}</Label>
                  <Input
                    id='practice-words'
                    max={500}
                    min={40}
                    onChange={(event) => setMinWords(event.target.value)}
                    step={10}
                    type='number'
                    value={minWords}
                  />
                </div>
              ) : (
                <div className='space-y-2'>
                  <Label htmlFor='practice-sentences'>{t('sentenceCount')}</Label>
                  <Input
                    id='practice-sentences'
                    max={10}
                    min={3}
                    onChange={(event) => setSentenceCount(event.target.value)}
                    type='number'
                    value={sentenceCount}
                  />
                </div>
              )}
            </div>

            {effectiveKind === 'translation' && (
              <div className='space-y-2'>
                <Label htmlFor='practice-direction'>{t('direction')}</Label>
                <Select onValueChange={(value) => setDirection(value as PracticeDirection)} value={direction}>
                  <SelectTrigger id='practice-direction'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='ru-en'>{t('directions.ru-en')}</SelectItem>
                    <SelectItem value='en-ru'>{t('directions.en-ru')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {error && <AiErrorNotice code={error} />}

            {providerReady ? (
              <Button className='w-full' disabled={blocked} onClick={() => void generate()} size='lg'>
                {generating ? <LoaderCircle className='animate-spin' /> : <WandSparkles />}
                {generating ? t('generating') : t('generate')}
              </Button>
            ) : (
              <AiErrorNotice
                actions={
                  <Button asChild size='sm' variant='outline'>
                    <Link to='/settings'>{t('openSettings')}</Link>
                  </Button>
                }
                code='missing_config'
                title={tCommon('aiNotConfigured')}
              />
            )}
          </CardContent>
        </Card>

        <Card className='min-w-0 gap-4 self-start p-5'>
          <CardHeader>
            <CardTitle>{t('recent')}</CardTitle>
            <CardDescription>{t('recentHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <p className='rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground'>
                {t('empty')}
              </p>
            ) : (
              <div className='space-y-2'>
                {sessions.slice(0, 10).map((session) => (
                  <div className='flex items-center gap-2 rounded-xl border p-3' key={session.id}>
                    <button
                      className='min-w-0 flex-1 text-left'
                      onClick={() => void navigate({ params: { sessionId: session.id }, to: '/practice/$sessionId' })}
                      type='button'
                    >
                      <p className='truncate text-sm font-medium'>{session.title}</p>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {t(`kinds.${session.kind}`)} · {session.level} ·{' '}
                        {formatDate(session.createdAt, i18n.language, { dateStyle: 'medium' })}
                      </p>
                    </button>
                    {session.evaluation ? (
                      <Badge variant='secondary'>{session.evaluation.score}%</Badge>
                    ) : (
                      <Badge variant='outline'>{t('draft')}</Badge>
                    )}
                    <Button
                      aria-label={t('deleteSession')}
                      onClick={() => void deleteSession(session)}
                      size='icon-sm'
                      type='button'
                      variant='ghost'
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {generating && overlayEnabled && !overlayClosed && <GenerationOverlay onClose={() => setOverlayClosed(true)} />}
    </div>
  );
}
