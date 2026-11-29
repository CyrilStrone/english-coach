import { AiErrorNotice } from '@local/components/ai-error-notice';
import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { Label } from '@local/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { generatePackTestSet } from '@local/features/packs/pack-ai';
import { TestSetSchema } from '@local/features/packs/packs.schema';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Layers,
  LoaderCircle,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

export function PagePack() {
  const { packId } = useParams({ strict: false }) as { packId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'pack' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { packAttempts, packTestSets, packs, settings } = useStorage();
  const { data: packRows } = useLiveQuery((q) => q.from({ pack: packs }));
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: packAttempts }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const navigate = useNavigate();

  const pack = (packRows ?? []).find((row) => row.id === packId);
  const levels = useMemo(() => [...(pack?.config.levels ?? [])].sort((a, b) => a.order - b.order), [pack]);
  const sections = useMemo(
    () =>
      [...(pack?.config.sections ?? [])].sort((a, b) => {
        const level = (id: string) => levels.findIndex((item) => item.id === id);
        return level(a.level) - level(b.level) || a.order - b.order;
      }),
    [levels, pack],
  );
  const testSets = (testSetRows ?? []).filter((row) => row.packId === packId);
  const attempts = (attemptRows ?? []).filter((row) => row.packId === packId);
  const [addOpen, setAddOpen] = useState(false);
  const [addUrl, setAddUrl] = useState('');
  const [addSectionId, setAddSectionId] = useState(sections[0]?.id ?? '');
  const [adding, setAdding] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateSectionId, setGenerateSectionId] = useState(sections[0]?.id ?? '');
  const [generateCount, setGenerateCount] = useState('5');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!addSectionId && sections[0]) setAddSectionId(sections[0].id);
    if (!generateSectionId && sections[0]) setGenerateSectionId(sections[0].id);
  }, [addSectionId, generateSectionId, sections]);

  const appSettings = settingsRows?.find((row) => row.id === 'app');
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  if (!pack) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('notFound')}</CardTitle>
          <CardDescription>{t('notFoundText')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/library'>{tCommon('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const addTest = async () => {
    setAdding(true);
    try {
      const response = await fetch(addUrl.trim(), { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = TestSetSchema.parse(await response.json());
      await packTestSets
        .insert({
          data,
          key: `${pack.id}:user:${data.id}`,
          packId: pack.id,
          sectionId: addSectionId || sections[0]?.id || '',
          source: 'user',
          version: data.version,
        })
        .when('settled');
      setAddUrl('');
      setAddOpen(false);
      toast.success(t('testAdded'));
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setAdding(false);
    }
  };

  const generate = async () => {
    if (!appSettings || !providerReady) return;
    const section = sections.find((item) => item.id === generateSectionId);
    if (!section) return;

    setGenerating(true);
    try {
      const theory =
        pack.theory[`${section.id}:${i18n.language}`] ??
        pack.theory[`${section.id}:en-US`] ??
        pack.theory[`${section.id}:ru-RU`] ??
        '';
      const data = await generatePackTestSet({
        apiKey,
        config: toProviderConfig(appSettings),
        feedbackLanguage: appSettings.feedbackLanguage,
        pack,
        section,
        taskCount: Number(generateCount),
        taskTypes: pack.config.generation.taskTypes,
        theory,
      });
      await packTestSets
        .insert({
          data,
          key: `${pack.id}:generated:${data.id}`,
          packId: pack.id,
          sectionId: section.id,
          source: 'generated',
          version: data.version,
        })
        .when('settled');
      setGenerateOpen(false);
      toast.success(t('generated'));
      void navigate({
        params: { packId: pack.id, testSetId: data.id },
        to: '/library/$packId/tests/$testSetId',
      });
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link to='/library'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader
        actions={
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant='outline'>v{pack.version}</Badge>
            <Badge variant='secondary'>{pack.language.toUpperCase()}</Badge>
            <Badge variant='outline'>{t('sectionsCount', { count: sections.length })}</Badge>
            <Button onClick={() => setGenerateOpen((value) => !value)} size='sm'>
              <Sparkles />
              {t('generateTest')}
            </Button>
            <Button onClick={() => setAddOpen((value) => !value)} size='sm' variant='outline'>
              <Plus />
              {t('addTest')}
            </Button>
          </div>
        }
        description={localizedText(pack.description, i18n.language)}
        title={localizedText(pack.title, i18n.language)}
      />

      {generateOpen && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>{t('generateTest')}</CardTitle>
            <CardDescription>{t('generateHint')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {!providerReady ? (
              <AiErrorNotice
                actions={
                  <Button asChild size='sm' variant='outline'>
                    <Link to='/settings'>{t('openSettings')}</Link>
                  </Button>
                }
                code='missing_config'
              />
            ) : (
              <div className='grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end'>
                <div className='space-y-2'>
                  <Label htmlFor='generate-section'>{t('section')}</Label>
                  <Select onValueChange={setGenerateSectionId} value={generateSectionId}>
                    <SelectTrigger id='generate-section'>
                      <SelectValue placeholder={t('section')} />
                    </SelectTrigger>
                    <SelectContent>
                      {sections.map((section) => (
                        <SelectItem key={section.id} value={section.id}>
                          {localizedText(section.title, i18n.language)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='generate-count'>{t('taskCount')}</Label>
                  <Select onValueChange={setGenerateCount} value={generateCount}>
                    <SelectTrigger className='w-24' id='generate-count'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {['3', '5', '8', '10'].map((count) => (
                        <SelectItem key={count} value={count}>
                          {count}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button disabled={generating || !generateSectionId} onClick={() => void generate()}>
                  {generating ? <LoaderCircle className='animate-spin' /> : <Sparkles />}
                  {generating ? t('generating') : t('generateAction')}
                </Button>
              </div>
            )}
            <div className='flex flex-wrap gap-1.5'>
              {pack.config.generation.taskTypes.map((type) => (
                <Badge key={type} variant='outline'>
                  {t(`taskTypes.${type}`)}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {addOpen && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>{t('addTest')}</CardTitle>
            <CardDescription>{t('addTestHint')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end'>
              <div className='space-y-2'>
                <Label htmlFor='pack-test-section'>{t('section')}</Label>
                <Select onValueChange={setAddSectionId} value={addSectionId}>
                  <SelectTrigger id='pack-test-section'>
                    <SelectValue placeholder={t('section')} />
                  </SelectTrigger>
                  <SelectContent>
                    {sections.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {localizedText(section.title, i18n.language)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='pack-test-url'>{t('testUrl')}</Label>
                <Input
                  id='pack-test-url'
                  onChange={(event) => setAddUrl(event.target.value)}
                  placeholder='https://…/test-set.json'
                  value={addUrl}
                />
              </div>
              <Button disabled={!addUrl.trim() || !addSectionId || adding} onClick={() => void addTest()}>
                {adding ? <LoaderCircle className='animate-spin' /> : <Plus />}
                {t('add')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className='space-y-8'>
        {levels.map((level) => {
          const levelSections = sections.filter((section) => section.level === level.id);
          if (levelSections.length === 0) return null;

          return (
            <section className='space-y-3' key={level.id}>
              <div className='flex items-center gap-3'>
                <h2 className='text-xl font-semibold tracking-tight'>{level.id}</h2>
                <Badge variant='outline'>{levelSections.length}</Badge>
              </div>

              {levelSections.map((section) => {
                const sectionSets = testSets.filter((item) => item.sectionId === section.id);
                const sectionAttempts = attempts
                  .filter((item) => item.sectionId === section.id)
                  .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

                return (
                  <Card key={section.id}>
                    <CardHeader>
                      <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
                        <div className='min-w-0 space-y-1.5'>
                          <CardTitle className='flex items-center gap-2 text-lg'>
                            <Layers className='size-4 text-primary' />
                            {localizedText(section.title, i18n.language)}
                          </CardTitle>
                          <CardDescription className='leading-6'>
                            {localizedText(section.description, i18n.language)}
                          </CardDescription>
                        </div>
                        <Button asChild size='sm' variant='outline'>
                          <Link
                            params={{ packId: pack.id, sectionId: section.id }}
                            to='/library/$packId/theory/$sectionId'
                          >
                            <BookOpen />
                            {t('theory')}
                          </Link>
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className='space-y-3'>
                      {sectionSets.length === 0 ? (
                        <p className='rounded-xl border border-dashed p-4 text-sm text-muted-foreground'>
                          {t('noTests')}
                        </p>
                      ) : (
                        sectionSets.map((set) => {
                          const setAttempts = sectionAttempts.filter((item) => item.testSetKey === set.key);
                          const last = setAttempts[0];

                          return (
                            <div className='rounded-xl border p-4' key={set.key}>
                              <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                                <div className='min-w-0'>
                                  <p className='font-medium'>{localizedText(set.data.title, i18n.language)}</p>
                                  <p className='mt-1 text-xs text-muted-foreground'>
                                    {t('tasksCount', { count: set.data.tasks.length })}
                                    {last && <> · {t('lastScore', { value: last.score })}</>}
                                  </p>
                                </div>
                                <Button asChild size='sm'>
                                  <Link
                                    params={{ packId: pack.id, testSetId: set.data.id }}
                                    to='/library/$packId/tests/$testSetId'
                                  >
                                    <Play />
                                    {t('start')}
                                  </Link>
                                </Button>
                              </div>
                              {setAttempts.length > 0 && (
                                <div className='mt-3 space-y-1 border-t pt-3'>
                                  {setAttempts.slice(0, 3).map((attempt) => (
                                    <div
                                      className='flex items-center justify-between gap-3 text-xs text-muted-foreground'
                                      key={attempt.id}
                                    >
                                      <span>
                                        {formatDate(attempt.completedAt, i18n.language, {
                                          dateStyle: 'medium',
                                          timeStyle: 'short',
                                        })}
                                      </span>
                                      <span className='flex items-center gap-1 font-medium text-foreground'>
                                        <CheckCircle2 className='size-3 text-primary' />
                                        {attempt.correct}/{attempt.total}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}

                      {section.rules?.length ? (
                        <div className='flex flex-wrap gap-1.5 pt-1'>
                          {section.rules.map((rule) => (
                            <Badge key={rule.id} variant='outline'>
                              {rule.name}
                            </Badge>
                          ))}
                        </div>
                      ) : null}

                      <Button asChild className='w-full sm:w-auto' size='sm' variant='ghost'>
                        <Link
                          params={{ packId: pack.id, sectionId: section.id }}
                          to='/library/$packId/theory/$sectionId'
                        >
                          <Brain />
                          {t('openTheory')}
                          <ArrowRight />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
