import { ActivityStatusBadge } from '@local/components/activity-status-badge';
import { AiErrorNotice } from '@local/components/ai-error-notice';
import { HistoryCard, HistoryRow } from '@local/components/history-row';
import { MasteryBadge } from '@local/components/mastery-badge';
import { NumberStepper } from '@local/components/number-stepper';
import { SetupLayout } from '@local/components/setup-layout';
import { SummaryCard } from '@local/components/summary-card';
import { TopicOptionCard } from '@local/components/topic-option-card';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Label } from '@local/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@local/components/ui/select';
import { Separator } from '@local/components/ui/separator';
import { useOnlineStatus } from '@local/core/hooks/use-online-status';
import { fromTestStatus } from '@local/features/activity/activity.status';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import type { GenerationSettings } from '@local/features/ai/ai.prompts';
import { generateTest } from '@local/features/ai/ai.service';
import { buildTopicProgress, getSuggestedTopics } from '@local/features/progress/progress';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { getTopic, TOPICS } from '@local/features/topics/topics.registry';
import { TOPIC_LEVELS, type TopicLevel } from '@local/features/topics/topics.schema';
import { formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowRight, BookOpen, BookOpenCheck, Clock3, LoaderCircle, Plus, Settings2, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

function errorCode(error: unknown) {
  return asAiErrorCode(error instanceof AiServiceError ? error.code : 'unknown');
}

export function PracticeSetup() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'practice' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tTheory } = useTranslation('translation', { keyPrefix: 'theory' });
  const { settings, tests, attempts } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const { data: testRows } = useLiveQuery((q) => q.from({ test: tests }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const search = useSearch({ strict: false }) as { topic?: string };
  const searchTopicId = search.topic && getTopic(search.topic) ? search.topic : undefined;

  const appSettings = settingsRows?.find((row) => row.id === 'app') ?? null;
  const [selectedTopicId, setSelectedTopicId] = useState(searchTopicId ?? TOPICS[0]?.id ?? '');
  const topic = getTopic(selectedTopicId) ?? TOPICS[0];
  const [level, setLevel] = useState<TopicLevel>(topic?.level ?? 'B1');
  const [writingTasks, setWritingTasks] = useState(topic?.generation.writing.tasks ?? 4);
  const [clozeExercises, setClozeExercises] = useState(topic?.generation.cloze.exercises ?? 4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: AiErrorCode; detail?: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (searchTopicId) setSelectedTopicId(searchTopicId);
  }, [searchTopicId]);

  // Keep the chosen topic in the URL so switching the test type keeps it.
  useEffect(() => {
    if (searchTopicId || !selectedTopicId) return;

    void navigate({
      to: '/tests',
      search: { type: 'test', topic: selectedTopicId },
      replace: true,
      resetScroll: false,
    });
  }, [navigate, searchTopicId, selectedTopicId]);

  useEffect(() => {
    if (!topic) return;
    setLevel(topic.level);
    setWritingTasks(topic.generation.writing.tasks);
    setClozeExercises(topic.generation.cloze.exercises);
  }, [topic]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const sortedTests = useMemo(
    () => [...(testRows ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [testRows],
  );
  const topicProgressList = useMemo(() => buildTopicProgress(TOPICS, attemptRows ?? []), [attemptRows]);
  const progressByTopic = useMemo(
    () => new Map(topicProgressList.map((item) => [item.topic.id, item])),
    [topicProgressList],
  );
  const suggested = useMemo(() => getSuggestedTopics(topicProgressList, 2), [topicProgressList]);
  const suggestedIds = new Set(suggested.map((item) => item.topic.id));
  const showSelectedTopic = Boolean(topic && !suggestedIds.has(topic.id));
  const topicProgress = progressByTopic.get(topic?.id ?? '');
  const activeTest = sortedTests.find((test) => test.status === 'in_progress' && !test.attemptId);
  const recentTests = sortedTests.slice(0, 5);
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  const handleGenerate = async () => {
    if (!appSettings || !topic) return;
    if (writingTasks === 0 && clozeExercises === 0) return;

    try {
      setError(null);
      setBusy(true);
      if (!providerReady) throw new AiServiceError('missing_config', 'Provider is not configured');
      if (!navigator.onLine) throw new AiServiceError('network_cors', 'Offline');

      const controller = new AbortController();
      abortRef.current = controller;

      const generation: GenerationSettings = {
        level,
        writingTasks,
        clozeExercises,
        blanksPerExercise: topic.generation.cloze.blanksPerExercise,
        distractorsPerExercise: topic.generation.cloze.distractorsPerExercise,
      };

      const generated = await generateTest({
        topic,
        settings: generation,
        config: toProviderConfig(appSettings),
        apiKey,
        signal: controller.signal,
      });

      const transaction = tests.insert(generated);
      await transaction.when('settled');
      await navigate({ to: '/tests/$testId', params: { testId: generated.id } });
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      setError({ code: errorCode(reason), detail: reason instanceof Error ? reason.message : String(reason) });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    void navigate({
      to: '/tests',
      search: { type: 'test', topic: topicId },
      replace: true,
      resetScroll: false,
    });
  };

  if (!topic) {
    return <div className='py-16 text-center text-sm text-muted-foreground'>{t('noTopics')}</div>;
  }

  return (
    <div className='space-y-6'>
      {activeTest && (
        <Card className='border-primary/30 bg-accent/30'>
          <CardContent className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
            <div>
              <p className='flex items-center gap-2 font-medium'>
                <Clock3 className='size-4 text-primary' />
                {t('resume.title')}
              </p>
              <p className='mt-1 text-sm text-muted-foreground'>{activeTest.title}</p>
            </div>
            <Button asChild>
              <Link params={{ testId: activeTest.id }} to='/tests/$testId'>
                {t('resume.action')}
                <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <SetupLayout
        aside={
          <SummaryCard
            description={localizedText(topic.description, i18n.language)}
            icon={Sparkles}
            title={localizedText(topic.title, i18n.language)}
          >
            <div className='grid grid-cols-2 gap-3'>
              <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                <p className='text-xs leading-4 text-muted-foreground'>{t('settings.writingTasksShort')}</p>
                <p className='text-2xl font-semibold tabular-nums'>{writingTasks}</p>
              </div>
              <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                <p className='text-xs leading-4 text-muted-foreground'>{t('settings.clozeExercisesShort')}</p>
                <p className='text-2xl font-semibold tabular-nums'>{clozeExercises}</p>
              </div>
            </div>

            <Separator />

            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2 text-sm'>
                <Badge variant='outline'>{level}</Badge>
                <MasteryBadge attempts={topicProgress?.count ?? 0} value={topicProgress?.mastery ?? null} />
                <span className='min-w-0 text-muted-foreground'>
                  {topic.rules.map((rule) => rule.name).join(' + ')}
                </span>
              </div>
              {error && <AiErrorNotice code={error.code} detail={error.detail} />}
              <Button
                className='w-full'
                disabled={busy || !providerReady || !online || (writingTasks === 0 && clozeExercises === 0)}
                onClick={() => void handleGenerate()}
                size='lg'
              >
                {busy ? <LoaderCircle className='animate-spin' /> : <Plus />}
                {busy ? t('generate.generating') : t('generate.action')}
              </Button>
              {busy ? (
                <Button className='w-full' onClick={handleCancel} size='lg' variant='ghost'>
                  {tCommon('cancel')}
                </Button>
              ) : null}
              <Button asChild className='w-full' size='lg' variant='outline'>
                <Link params={{ topicId: topic.id }} to='/theory/$topicId'>
                  <BookOpen />
                  {tTheory('open')}
                </Link>
              </Button>
              <p className='text-center text-xs leading-5 text-muted-foreground'>{t('generate.hint')}</p>
            </div>
          </SummaryCard>
        }
      >
        <Card>
          <CardHeader>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
              <div className='space-y-1.5'>
                <CardTitle className='flex items-center gap-2'>
                  <BookOpenCheck className='size-4 text-primary' />
                  {t('topic.title')}
                </CardTitle>
                <CardDescription>{t('topic.description')}</CardDescription>
              </div>
              <Select onValueChange={handleSelectTopic} value={selectedTopicId}>
                <SelectTrigger aria-label={t('topic.choose')} className='w-full sm:w-64' size='sm'>
                  <SelectValue placeholder={t('topic.choose')} />
                </SelectTrigger>
                <SelectContent>
                  {TOPIC_LEVELS.map((item) => {
                    const topics = TOPICS.filter((entry) => entry.level === item);
                    if (topics.length === 0) return null;

                    return (
                      <SelectGroup key={item}>
                        <SelectLabel>{item}</SelectLabel>
                        {topics.map((entry) => (
                          <SelectItem key={entry.id} value={entry.id}>
                            {localizedText(entry.title, i18n.language)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='space-y-3'>
              <p className='text-xs font-medium tracking-wide text-muted-foreground uppercase'>
                {t('topic.suggested')}
              </p>
              {suggested.map((item) => (
                <TopicOptionCard
                  active={item.topic.id === selectedTopicId}
                  attempts={item.count}
                  key={item.topic.id}
                  mastery={item.mastery}
                  onSelect={() => handleSelectTopic(item.topic.id)}
                  reason={item.reason}
                  topic={item.topic}
                />
              ))}
            </div>

            {showSelectedTopic && (
              <div className='space-y-3'>
                <p className='text-xs font-medium tracking-wide text-muted-foreground uppercase'>
                  {t('topic.selected')}
                </p>
                <TopicOptionCard
                  active
                  attempts={topicProgress?.count ?? 0}
                  mastery={topicProgress?.mastery ?? null}
                  onSelect={() => handleSelectTopic(topic.id)}
                  topic={topic}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <Settings2 className='size-4 text-primary' />
              {t('settings.title')}
            </CardTitle>
            <CardDescription>{t('settings.description')}</CardDescription>
          </CardHeader>
          <CardContent className='grid items-start gap-4 md:grid-cols-3'>
            <div className='space-y-2'>
              <Label className='flex min-h-10 items-start leading-5' htmlFor='test-level'>
                {t('settings.level')}
              </Label>
              <Select onValueChange={(value) => setLevel(value as TopicLevel)} value={level}>
                <SelectTrigger id='test-level'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TOPIC_LEVELS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-2'>
              <Label className='flex min-h-10 items-start leading-5'>{t('settings.writingTasks')}</Label>
              <NumberStepper
                decreaseLabel={tCommon('decrease')}
                increaseLabel={tCommon('increase')}
                label={t('settings.writingTasks')}
                max={8}
                min={clozeExercises === 0 ? 1 : 0}
                onChange={setWritingTasks}
                value={writingTasks}
              />
            </div>
            <div className='space-y-2'>
              <Label className='flex min-h-10 items-start leading-5'>{t('settings.clozeExercises')}</Label>
              <NumberStepper
                decreaseLabel={tCommon('decrease')}
                increaseLabel={tCommon('increase')}
                label={t('settings.clozeExercises')}
                max={8}
                min={writingTasks === 0 ? 1 : 0}
                onChange={setClozeExercises}
                value={clozeExercises}
              />
            </div>
            <p className='text-xs leading-5 text-muted-foreground md:col-span-3'>{t('settings.oneTypeHint')}</p>
          </CardContent>
        </Card>

        <HistoryCard
          action={
            recentTests.length > 0 ? (
              <Button asChild size='sm' variant='ghost'>
                <Link to='/progress'>{tCommon('showAll')}</Link>
              </Button>
            ) : undefined
          }
          description={t('recent.description')}
          empty={t('recent.empty')}
          icon={BookOpenCheck}
          isEmpty={recentTests.length === 0}
          title={t('recent.title')}
        >
          {recentTests.map((test) => {
            const status = fromTestStatus(test.status);

            return (
              <HistoryRow
                badge={status === 'completed' ? undefined : <ActivityStatusBadge status={status} />}
                key={test.id}
                meta={formatDate(test.createdAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
                onSelect={() => void navigate({ to: '/tests/$testId', params: { testId: test.id } })}
                title={test.title}
              />
            );
          })}
        </HistoryCard>
      </SetupLayout>
    </div>
  );
}
