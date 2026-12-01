import { AiErrorNotice } from '@local/components/ai-error-notice';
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
} from '@local/components/ui/alert-dialog';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { Label } from '@local/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@local/components/ui/tabs';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { GenerationOverlay } from '@local/features/ai/generation-overlay';
import { generatePackTestSet } from '@local/features/packs/pack-ai';
import { CARD_TASK_TYPES, resolveModeSettings } from '@local/features/packs/packs.modes';
import type { InstalledTestSet, TestMode, TestSet, TestTaskType } from '@local/features/packs/packs.schema';
import { TestSetSchema } from '@local/features/packs/packs.schema';
import { packTheory, selectCurrentAttempts } from '@local/features/packs/packs.selectors';
import { readUiPreferences } from '@local/features/preferences/preferences.storage';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { readSyncPreferences } from '@local/features/sync/sync.storage';
import {
  parseTheorySections,
  stripPracticeSections,
  stripReviewMarkers,
  type TheorySection,
} from '@local/features/theory/theory-sections';
import { cn, formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import {
  ArrowLeft,
  BookOpen,
  Brain,
  Layers,
  ListChecks,
  LoaderCircle,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

const MODES: TestMode[] = ['test', 'cards', 'theory-review'];
const MODE_ICONS = { cards: Layers, test: BookOpen, 'theory-review': Brain } as const;

export function PageEntry() {
  const { entryId } = useParams({ strict: false }) as { entryId?: string };
  const search = useSearch({ strict: false }) as { type?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'catalog' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { activePack } = useSubject();
  const { packAttempts, packTestSets, settings } = useStorage();
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: packAttempts }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const navigate = useNavigate();
  const mode: TestMode = MODES.includes(search.type as TestMode) ? (search.type as TestMode) : 'test';
  const entry = activePack?.config.catalog.find((item) => item.id === entryId);
  const [taskCount, setTaskCount] = useState('5');
  const [taskTypes, setTaskTypes] = useState<TestTaskType[]>([]);
  const [level, setLevel] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatingSectionId, setGeneratingSectionId] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<AiErrorCode | null>(null);
  const [overlayClosed, setOverlayClosed] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [addMode, setAddMode] = useState<TestMode>(mode);
  const [addUrl, setAddUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [deleteKey, setDeleteKey] = useState<string | null>(null);
  const [deleteSectionId, setDeleteSectionId] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  useEffect(() => {
    const resolved = resolveModeSettings(activePack, entry, mode);
    setTaskCount(String(resolved.taskCount));
    setTaskTypes(resolved.taskTypes);
    setAddMode(mode);
    setGenerationError(null);
  }, [activePack, entry, mode]);

  useEffect(() => {
    setLevel(entry?.level ?? entry?.group ?? '');
  }, [entry?.group, entry?.level]);

  const testSets = (testSetRows ?? []).filter((row) => row.packId === activePack?.id && row.entryId === entryId);
  const attempts = selectCurrentAttempts(attemptRows ?? [], testSetRows ?? [], activePack?.id, entryId ?? '').sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );

  const appSettings = settingsRows?.find((row) => row.id === 'app');
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  if (!activePack || !entry) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('notFound')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/catalog'>{tCommon('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const fullTheory = stripPracticeSections(packTheory(activePack, entry.id));
  const sections = mode === 'theory-review' ? parseTheorySections(fullTheory, entry.title) : [];
  const modeSets = testSets.filter((set) => set.data.mode === mode).reverse();
  const ModeIcon = MODE_ICONS[mode];
  const modeAttempts = attempts.filter((attempt) => modeSets.some((set) => set.key === attempt.testSetKey));
  const bestScore = modeAttempts.length > 0 ? Math.max(...modeAttempts.map((attempt) => attempt.score)) : null;
  const recent = modeAttempts.slice(0, 3);
  const mastery =
    recent.length > 0 ? Math.round(recent.reduce((sum, attempt) => sum + attempt.score, 0) / recent.length) : null;
  const allowedTypes = activePack.config.generation.taskTypes;
  const selectableTypes =
    mode === 'cards' ? CARD_TASK_TYPES.filter((type) => allowedTypes.includes(type)) : allowedTypes;
  const configuredLevels = activePack.config.levels ?? [];
  const baseLevels = configuredLevels.length > 0 ? configuredLevels : activePack.config.groups.map((item) => item.id);
  const selectedLevel = level || entry.level || entry.group;
  const levelOptions = baseLevels.includes(selectedLevel) ? baseLevels : [...baseLevels, selectedLevel];

  const sectionStats = new Map<
    string,
    {
      attempts: number;
      best: number | null;
      completed: boolean;
      latest: InstalledTestSet | undefined;
      pending: InstalledTestSet | undefined;
      sets: number;
    }
  >();
  for (const section of sections) {
    const sectionSets = modeSets.filter((set) => set.data.sectionId === section.id);
    const sectionAttempts = attempts.filter((attempt) => sectionSets.some((set) => set.key === attempt.testSetKey));
    const pending = sectionSets.find((set) => !sectionAttempts.some((attempt) => attempt.testSetKey === set.key));
    sectionStats.set(section.id, {
      attempts: sectionAttempts.length,
      best: sectionAttempts.length > 0 ? Math.max(...sectionAttempts.map((attempt) => attempt.score)) : null,
      completed: sectionAttempts.length > 0,
      latest: sectionSets[0],
      pending,
      sets: sectionSets.length,
    });
  }
  const completedSections = sections.filter((section) => sectionStats.get(section.id)?.completed).length;
  const nextSection = sections.find((section) => !sectionStats.get(section.id)?.completed) ?? sections[0];
  const pendingSet = modeSets.find((set) => !modeAttempts.some((attempt) => attempt.testSetKey === set.key));

  const setMode = (next: TestMode) => {
    if (next === mode) return;
    setGenerationError(null);
    void navigate({
      params: { entryId: entry.id },
      replace: true,
      resetScroll: false,
      search: { type: next },
      to: '/catalog/$entryId',
    });
  };

  const toggleTaskType = (type: TestTaskType) => {
    setTaskTypes((current) => {
      if (current.includes(type)) return current.length > 1 ? current.filter((item) => item !== type) : current;
      return [...current, type];
    });
  };

  const activeToggleClass =
    'border-primary bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground';

  const taskTypeLabel = (type: TestTaskType) =>
    mode === 'cards' && (type === 'cloze' || type === 'spot-error')
      ? t(`cardTaskTypes.${type}`)
      : t(`taskTypes.${type}`);

  const generate = async (section?: TheorySection) => {
    if (!appSettings || !providerReady) return;
    if (mode === 'theory-review' && !section) return;

    setGenerating(true);
    setGeneratingSectionId(section?.id ?? 'summary');
    setGenerationError(null);
    setOverlayEnabled(readUiPreferences().generationOverlay);
    setOverlayClosed(false);
    const notifications = readSyncPreferences().notifications;
    try {
      const resolved = resolveModeSettings(activePack, entry, mode);
      const theorySection = mode === 'theory-review' ? section : undefined;
      const data = await generatePackTestSet({
        apiKey,
        config: toProviderConfig(appSettings),
        explanationLanguage: activePack.config.theoryLanguage,
        level: selectedLevel,
        mode,
        pack: activePack,
        section: entry,
        taskCount: Number(taskCount) || resolved.taskCount,
        taskLanguage: activePack.config.language,
        taskTypes: taskTypes.length > 0 ? taskTypes : resolved.taskTypes,
        theory: theorySection?.markdown ?? stripReviewMarkers(fullTheory),
        theorySection: theorySection ? { id: theorySection.id, title: theorySection.title } : undefined,
      });
      await packTestSets
        .insert({
          data,
          entryId: entry.id,
          key: `${activePack.id}:generated:${data.id}`,
          packId: activePack.id,
          source: 'generated',
          version: data.version,
        })
        .when('settled');
      if (notifications) toast.success(t('generated', { mode: t(`modes.${mode}`) }));
      void navigate({
        params: { entryId: entry.id, testSetId: data.id },
        to: '/catalog/$entryId/tests/$testSetId',
      });
    } catch (reason) {
      setGenerationError(asAiErrorCode(reason instanceof AiServiceError ? reason.code : 'unknown'));
      if (notifications) {
        toast.error(tCommon('error'), {
          description: reason instanceof Error ? reason.message : String(reason),
        });
      }
    } finally {
      setGenerating(false);
      setGeneratingSectionId(null);
    }
  };

  const addTest = async () => {
    setAdding(true);
    try {
      const response = await fetch(addUrl.trim(), { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const raw = TestSetSchema.parse(await response.json());
      const data: TestSet = { ...raw, mode: addMode };
      await packTestSets
        .insert({
          data,
          entryId: entry.id,
          key: `${activePack.id}:user:${data.id}`,
          packId: activePack.id,
          source: 'user',
          version: data.version,
        })
        .when('settled');
      setAddUrl('');
      if (readSyncPreferences().notifications) toast.success(t('testAdded'));
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setAdding(false);
    }
  };

  const deleteSet = async (key: string) => {
    setDeletingKey(key);
    try {
      await packTestSets.delete([key]).when('settled');
      const relatedAttempts = (attemptRows ?? []).filter((attempt) => attempt.testSetKey === key);
      if (relatedAttempts.length > 0) {
        await packAttempts.delete(relatedAttempts.map((attempt) => attempt.id)).when('settled');
      }
      if (readSyncPreferences().notifications) toast.success(t('setDeleted'));
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setDeletingKey(null);
    }
  };

  const deleteSection = async (sectionId: string) => {
    const keys = modeSets.filter((set) => set.data.sectionId === sectionId).map((set) => set.key);
    if (keys.length === 0) return;

    setDeletingKey(`section:${sectionId}`);
    try {
      const relatedAttempts = (attemptRows ?? []).filter((attempt) => keys.includes(attempt.testSetKey));
      if (relatedAttempts.length > 0) {
        await packAttempts.delete(relatedAttempts.map((attempt) => attempt.id)).when('settled');
      }
      await packTestSets.delete(keys).when('settled');
      if (readSyncPreferences().notifications) toast.success(t('sectionDeleted'));
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setDeletingKey(null);
    }
  };

  const primaryLabel = pendingSet ? t('continue') : t('generateAction');
  const countLabel =
    mode === 'cards' ? t('cardCount') : mode === 'theory-review' ? t('tasksPerSection') : t('taskCount');

  const startPrimary = () => {
    if (pendingSet) {
      void navigate({
        params: { entryId: entry.id, testSetId: pendingSet.data.id },
        to: '/catalog/$entryId/tests/$testSetId',
      });
      return;
    }

    void generate(mode === 'theory-review' ? nextSection : undefined);
  };

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link to='/catalog'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader
        actions={
          <Button asChild size='sm' variant='outline'>
            <Link params={{ entryId: entry.id }} to='/theory/$entryId'>
              <BookOpen />
              {t('theory')}
            </Link>
          </Button>
        }
        description={entry.description}
        eyebrow={activePack.title}
        title={entry.title}
      />

      <Tabs onValueChange={(value) => setMode(value as TestMode)} value={mode}>
        <TabsList className='grid h-auto w-full grid-cols-1 gap-2 rounded-none bg-transparent p-0 sm:grid-cols-3'>
          {MODES.map((item) => {
            const Icon = MODE_ICONS[item];
            return (
              <TabsTrigger
                className='h-auto justify-start gap-3 rounded-2xl border bg-card p-4 text-left whitespace-normal data-[state=active]:border-primary/50 data-[state=active]:bg-accent/20 data-[state=active]:shadow-none'
                key={item}
                value={item}
              >
                <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-primary'>
                  <Icon className='size-4' />
                </span>
                <span className='min-w-0'>
                  <span className='block text-sm font-medium'>{t(`modes.${item}`)}</span>
                  <span className='mt-0.5 block text-xs font-normal text-muted-foreground'>
                    {t(`modeHints.${item}`)}
                  </span>
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <div className={cn('grid gap-6', mode !== 'theory-review' && 'lg:grid-cols-[minmax(0,1fr)_360px]')}>
        <div className='min-w-0 space-y-6'>
          <Card className='gap-4 p-5'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2 text-base'>
                <Settings2 className='size-4 text-primary' />
                {t('parameters')}
              </CardTitle>
              <CardDescription>{t('parametersHint')}</CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='generate-count'>{countLabel}</Label>
                  <Select onValueChange={setTaskCount} value={taskCount}>
                    <SelectTrigger className='w-full' id='generate-count'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {['3', '4', '5', '8', '10'].map((count) => (
                        <SelectItem key={count} value={count}>
                          {count}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='level-select'>{t('level')}</Label>
                  <Select onValueChange={setLevel} value={selectedLevel}>
                    <SelectTrigger className='w-full' id='level-select'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {levelOptions.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {mode !== 'theory-review' && (
                <div className='space-y-2'>
                  <p className='text-sm font-medium'>{t('taskTypesLabel')}</p>
                  <div className='flex flex-wrap gap-1.5'>
                    {selectableTypes.map((type) => (
                      <Button
                        aria-pressed={taskTypes.includes(type)}
                        className={cn(taskTypes.includes(type) && activeToggleClass)}
                        key={type}
                        onClick={() => toggleTaskType(type)}
                        size='sm'
                        type='button'
                        variant='outline'
                      >
                        {taskTypeLabel(type)}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {mode === 'theory-review' && (
            <Card className='gap-4 p-5'>
              <CardHeader>
                <CardTitle className='flex items-center gap-2 text-base'>
                  <ListChecks className='size-4 text-primary' />
                  {t('sectionsTitle')}
                  <Badge variant='outline'>
                    {completedSections}/{sections.length}
                  </Badge>
                </CardTitle>
                <CardDescription>{t('sectionsHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                {sections.length === 0 ? (
                  <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                    {t('noTheory')}
                  </p>
                ) : (
                  <div className='divide-y'>
                    {sections.map((section, index) => {
                      const stats = sectionStats.get(section.id);
                      return (
                        <div className='flex items-center gap-3 py-3 first:pt-0 last:pb-0' key={section.id}>
                          <span className='flex size-7 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground'>
                            {index + 1}
                          </span>
                          <div className='min-w-0 flex-1'>
                            <p className='truncate text-sm font-medium'>{section.title}</p>
                            <p className='mt-0.5 text-xs text-muted-foreground'>
                              {stats?.completed
                                ? t('sectionCompleted', { score: stats.best ?? 0 })
                                : stats?.pending
                                  ? t('sectionInProgress')
                                  : t('sectionNotStarted')}
                            </p>
                          </div>
                          <div className='flex shrink-0 items-center gap-1'>
                            {stats?.pending ? (
                              <Button asChild size='sm' variant='outline'>
                                <Link
                                  params={{ entryId: entry.id, testSetId: stats.pending.data.id }}
                                  to='/catalog/$entryId/tests/$testSetId'
                                >
                                  <Play />
                                  {t('continue')}
                                </Link>
                              </Button>
                            ) : stats?.latest ? (
                              <Button asChild size='sm' variant='outline'>
                                <Link
                                  params={{ entryId: entry.id, testSetId: stats.latest.data.id }}
                                  to='/catalog/$entryId/tests/$testSetId'
                                >
                                  <Play />
                                  {t('retry')}
                                </Link>
                              </Button>
                            ) : (
                              <Button
                                disabled={!providerReady || generating}
                                onClick={() => void generate(section)}
                                size='sm'
                                type='button'
                                variant='outline'
                              >
                                {generatingSectionId === section.id ? (
                                  <LoaderCircle className='animate-spin' />
                                ) : (
                                  <Sparkles />
                                )}
                                {t('start')}
                              </Button>
                            )}
                            {Boolean(stats?.sets) && (
                              <Button
                                aria-label={t('regenerate')}
                                disabled={!providerReady || generating}
                                onClick={() => void generate(section)}
                                size='icon-sm'
                                title={t('regenerate')}
                                type='button'
                                variant='ghost'
                              >
                                {generatingSectionId === section.id ? (
                                  <LoaderCircle className='animate-spin' />
                                ) : (
                                  <RefreshCw />
                                )}
                              </Button>
                            )}
                            {Boolean(stats?.sets) && (
                              <Button
                                aria-label={t('deleteSection')}
                                disabled={deletingKey === `section:${section.id}`}
                                onClick={() => setDeleteSectionId(section.id)}
                                size='icon-sm'
                                title={t('deleteSection')}
                                type='button'
                                variant='ghost'
                              >
                                {deletingKey === `section:${section.id}` ? (
                                  <LoaderCircle className='animate-spin' />
                                ) : (
                                  <Trash2 />
                                )}
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card className='gap-4 p-5'>
            <CardHeader>
              <CardTitle className='flex items-center gap-2 text-base'>
                <ModeIcon className='size-4 text-primary' />
                {mode === 'theory-review' ? t('recentReviews') : t('setsTitle')}
                <Badge variant='outline'>{modeSets.length}</Badge>
              </CardTitle>
              <CardDescription>{t('setsHint')}</CardDescription>
            </CardHeader>
            <CardContent>
              {modeSets.length === 0 ? (
                <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                  {t('noSetsHint')}
                </p>
              ) : (
                <div className='space-y-2'>
                  {modeSets.map((set) => {
                    const last = modeAttempts.find((attempt) => attempt.testSetKey === set.key);
                    const deleting = deletingKey === set.key;
                    return (
                      <div
                        className='flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between'
                        key={set.key}
                      >
                        <div className='min-w-0 sm:min-w-44 sm:flex-1'>
                          <p className='text-sm font-medium break-words'>
                            {set.data.sectionTitle ?? localizedText(set.data.title, i18n.language)}
                          </p>
                          <p className='mt-1 text-xs text-muted-foreground'>
                            {t('tasksCount', { count: set.data.tasks.length })}
                            {last && (
                              <>
                                {' · '}
                                {t('lastScore', { value: last.score })}
                                {' · '}
                                {formatDate(last.completedAt, i18n.language, { dateStyle: 'medium' })}
                              </>
                            )}
                          </p>
                        </div>
                        <div className='flex shrink-0 flex-wrap gap-2'>
                          <Button asChild size='sm'>
                            <Link
                              params={{ entryId: entry.id, testSetId: set.data.id }}
                              to='/catalog/$entryId/tests/$testSetId'
                            >
                              <Play />
                              {last ? t('retry') : t('continue')}
                            </Link>
                          </Button>
                          <Button
                            disabled={deleting}
                            onClick={() => setDeleteKey(set.key)}
                            size='sm'
                            type='button'
                            variant='outline'
                          >
                            {deleting ? <LoaderCircle className='animate-spin' /> : <Trash2 />}
                            {t('deleteSet')}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className='gap-4 p-5'>
            <CardHeader>
              <CardTitle className='text-base'>{t('addTest')}</CardTitle>
              <CardDescription>{t('addTestHint')}</CardDescription>
            </CardHeader>
            <CardContent className='space-y-3'>
              <div className='grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end'>
                <div className='space-y-2'>
                  <Label htmlFor='test-mode'>{t('mode')}</Label>
                  <Select onValueChange={(value) => setAddMode(value as TestMode)} value={addMode}>
                    <SelectTrigger className='w-full sm:w-40' id='test-mode'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MODES.map((item) => (
                        <SelectItem key={item} value={item}>
                          {t(`modes.${item}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='test-url'>{t('testUrl')}</Label>
                  <Input
                    id='test-url'
                    onChange={(event) => setAddUrl(event.target.value)}
                    placeholder='https://…/test-set.json'
                    value={addUrl}
                  />
                </div>
                <Button className='w-full sm:w-auto' disabled={!addUrl.trim() || adding} onClick={() => void addTest()}>
                  {adding ? <LoaderCircle className='animate-spin' /> : <Plus />}
                  {t('add')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {mode !== 'theory-review' && (
          <Card className='h-fit min-w-0 gap-4 p-5 lg:sticky lg:top-6'>
            <CardHeader>
              <span className='mb-2 flex size-10 items-center justify-center rounded-xl border bg-muted/40 text-primary'>
                <ModeIcon className='size-5' />
              </span>
              <CardTitle>{entry.title}</CardTitle>
              <CardDescription className='leading-6'>{entry.description}</CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='grid grid-cols-2 gap-3'>
                <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                  <p className='text-xs leading-4 text-muted-foreground'>{t('summarySets')}</p>
                  <p className='text-2xl font-semibold tabular-nums'>{modeSets.length}</p>
                </div>
                <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                  <p className='text-xs leading-4 text-muted-foreground'>{t('summaryAttempts')}</p>
                  <p className='text-2xl font-semibold tabular-nums'>{modeAttempts.length}</p>
                </div>
              </div>

              <div className='flex flex-wrap items-center gap-2 text-sm'>
                <Badge variant='outline'>{selectedLevel}</Badge>
                <Badge variant='secondary'>{t(`modes.${mode}`)}</Badge>
                {mastery !== null && (
                  <span className='text-xs text-muted-foreground' title={t('modeMasteryHint')}>
                    {t('modeMasteryValue', { value: mastery })}
                  </span>
                )}
                {bestScore !== null && (
                  <span className='text-xs text-muted-foreground'>
                    {t('best')}: <strong className='text-foreground'>{bestScore}%</strong>
                  </span>
                )}
              </div>

              {generationError && <AiErrorNotice code={generationError} />}

              {providerReady ? (
                pendingSet ? (
                  <div className='grid grid-cols-2 gap-2'>
                    <Button className='w-full' disabled={generating} onClick={startPrimary} size='lg'>
                      <Play />
                      {t('continue')}
                    </Button>
                    <Button
                      aria-label={t('regenerate')}
                      className='w-full px-4'
                      disabled={generating}
                      onClick={() => void generate()}
                      size='lg'
                      title={t('regenerate')}
                      type='button'
                      variant='outline'
                    >
                      {generating && generatingSectionId === 'summary' ? (
                        <LoaderCircle className='animate-spin' />
                      ) : (
                        <RefreshCw />
                      )}
                      {t('newSet')}
                    </Button>
                  </div>
                ) : (
                  <Button className='w-full' disabled={generating} onClick={startPrimary} size='lg'>
                    {generating ? <LoaderCircle className='animate-spin' /> : <Sparkles />}
                    {generating ? t('generating') : primaryLabel}
                  </Button>
                )
              ) : (
                <AiErrorNotice
                  actions={
                    <Button asChild size='sm' variant='outline'>
                      <Link to='/settings'>{t('openSettings')}</Link>
                    </Button>
                  }
                  className='border-warning/30 bg-warning/5 text-warning'
                  code='missing_config'
                  title={tCommon('aiNotConfigured')}
                />
              )}

              <Button asChild className='w-full' size='lg' variant='outline'>
                <Link params={{ entryId: entry.id }} to='/theory/$entryId'>
                  <BookOpen />
                  {t('theory')}
                </Link>
              </Button>
              <p className='text-center text-xs leading-5 text-muted-foreground'>{t('generateTime')}</p>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog onOpenChange={(open) => !open && setDeleteKey(null)} open={Boolean(deleteKey)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteSetTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteSetText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
              onClick={() => {
                if (deleteKey) void deleteSet(deleteKey);
              }}
            >
              {t('deleteSet')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog onOpenChange={(open) => !open && setDeleteSectionId(null)} open={Boolean(deleteSectionId)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteSectionTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteSectionText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
              onClick={() => {
                if (deleteSectionId) void deleteSection(deleteSectionId);
                setDeleteSectionId(null);
              }}
            >
              {t('deleteSection')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {generating && overlayEnabled && !overlayClosed && <GenerationOverlay onClose={() => setOverlayClosed(true)} />}
    </div>
  );
}
