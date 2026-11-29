import { ActivityStatusBadge } from '@local/components/activity-status-badge';
import { AiErrorNotice } from '@local/components/ai-error-notice';
import { HistoryCard, HistoryRow } from '@local/components/history-row';
import { MasteryBadge } from '@local/components/mastery-badge';
import { NumberStepper } from '@local/components/number-stepper';
import { RunProgress } from '@local/components/run-progress';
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
import { fromSessionStatus } from '@local/features/activity/activity.status';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { buildCardProgress, pickReviewTopics } from '@local/features/cards/cards.progress';
import type { CardDeckMode, CardGenerationSettings } from '@local/features/cards/cards.prompts';
import type { CardAnswer, CardDeck, CardSession, CardType } from '@local/features/cards/cards.schema';
import { generateCardDeck } from '@local/features/cards/cards.service';
import { buildTopicProgress, getSuggestedTopics } from '@local/features/progress/progress';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { getTopic, TOPICS } from '@local/features/topics/topics.registry';
import { TOPIC_LEVELS, type TopicConfig, type TopicLevel } from '@local/features/topics/topics.schema';
import { formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Layers, LoaderCircle, Play, Settings2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { CardsPlay } from './cards-play';

type CardTypeMode = 'mixed' | 'fill' | 'spot';
type Phase = 'setup' | 'playing';

const DEFAULT_CARD_COUNT = 10;
const MIN_CARD_COUNT = 5;
const MAX_CARD_COUNT = 20;

interface DeckMeta {
  mode: CardDeckMode;
  settings: CardGenerationSettings;
  topics: TopicConfig[];
  startedAt: string;
  providerLabel: string;
  model: string;
}

function errorCode(error: unknown) {
  return asAiErrorCode(error instanceof AiServiceError ? error.code : 'unknown');
}

function metaFromSession(session: CardSession, feedbackLanguage: CardGenerationSettings['feedbackLanguage']): DeckMeta {
  const topics = session.topicIds
    .map((topicId) => getTopic(topicId))
    .filter((item): item is TopicConfig => Boolean(item));

  return {
    mode: session.mode,
    settings: {
      level: session.level,
      cardCount: session.deck?.cards.length ?? session.cardCount,
      types: [...new Set((session.deck?.cards ?? []).map((card) => card.type))] as CardType[],
      feedbackLanguage,
    },
    topics,
    startedAt: session.startedAt,
    providerLabel: session.providerLabel,
    model: session.model,
  };
}

function sessionStatus(answers: CardAnswer[], total: number) {
  if (answers.length === 0) return 'created' as const;
  return answers.length >= total ? ('completed' as const) : ('incomplete' as const);
}

export function CardsSetup({ onRunningChange }: { onRunningChange?: (running: boolean) => void }) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'cards' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { settings: settingsCollection, attempts, cardSessions } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings: settingsCollection }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: cardSessionRows } = useLiveQuery((q) => q.from({ cardSession: cardSessions }));
  const search = useSearch({ strict: false }) as { topic?: string; session?: string; replay?: string };
  const searchTopicId = search.topic && getTopic(search.topic) ? search.topic : undefined;
  const navigate = useNavigate();
  const online = useOnlineStatus();

  const appSettings = settingsRows?.find((row) => row.id === 'app') ?? null;
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  const progress = useMemo(() => buildTopicProgress(TOPICS, attemptRows ?? []), [attemptRows]);
  const cardProgress = useMemo(() => buildCardProgress(TOPICS, cardSessionRows ?? []), [cardSessionRows]);
  const progressByTopic = useMemo(() => new Map(progress.map((item) => [item.topic.id, item])), [progress]);
  const cardProgressByTopic = useMemo(() => new Map(cardProgress.map((item) => [item.topicId, item])), [cardProgress]);
  const suggested = useMemo(() => getSuggestedTopics(progress, 2), [progress]);
  const reviewTopics = useMemo(
    () => pickReviewTopics({ progress, cards: cardProgress, limit: 3 }),
    [progress, cardProgress],
  );
  const recentSessions = useMemo(
    () =>
      [...(cardSessionRows ?? [])]
        .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
        .slice(0, 5),
    [cardSessionRows],
  );

  const [mode, setMode] = useState<CardDeckMode>('topic');
  const [selectedTopicId, setSelectedTopicId] = useState(
    searchTopicId ?? suggested[0]?.topic.id ?? TOPICS[0]?.id ?? '',
  );
  const topic = getTopic(selectedTopicId) ?? TOPICS[0];
  const [level, setLevel] = useState<TopicLevel>(topic?.level ?? 'A2');
  const [cardCount, setCardCount] = useState(DEFAULT_CARD_COUNT);
  const [typeMode, setTypeMode] = useState<CardTypeMode>('mixed');
  const [phase, setPhase] = useState<Phase>('setup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: AiErrorCode; detail?: string } | null>(null);
  const [deck, setDeck] = useState<CardDeck | null>(null);
  const [meta, setMeta] = useState<DeckMeta | null>(null);
  const [index, setIndex] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const resultsRef = useRef<CardAnswer[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const finishingRef = useRef(false);
  const loadedSessionRef = useRef<string | null>(null);
  const replayHandled = useRef<string | null>(null);

  const restartPlay = (session: CardSession) => {
    if (!session.deck) return;

    const nextMeta = metaFromSession(session, appSettings?.feedbackLanguage ?? 'ru-RU');
    const answers = session.status === 'completed' ? [] : session.answers;
    const resumeAt = Math.min(answers.length, Math.max(0, session.deck.cards.length - 1));

    setMode(session.mode);
    if (nextMeta.topics[0]) setSelectedTopicId(nextMeta.topics[0].id);
    setDeck(session.deck);
    setMeta(nextMeta);
    resultsRef.current = [...answers];
    setSessionId(session.id);
    finishingRef.current = false;
    setIndex(resumeAt);
    setError(null);
    setPhase('playing');
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: restores a run once per session id
  useEffect(() => {
    if (!search.session) {
      loadedSessionRef.current = null;
      return;
    }
    if (loadedSessionRef.current === search.session) return;

    const session = (cardSessionRows ?? []).find((item) => item.id === search.session);
    if (!session) return;

    loadedSessionRef.current = search.session;

    if (session.status === 'completed') {
      void navigate({ params: { sessionId: session.id }, to: '/progress/cards/$sessionId', replace: true });
      return;
    }

    if (!session.deck) {
      toast.error(t('replayMissing'));
      void navigate({ to: '/tests', search: { type: 'cards', topic: search.topic }, replace: true });
      return;
    }

    restartPlay(session);
  }, [cardSessionRows, navigate, search.session, search.topic, t]);

  useEffect(() => {
    if (!search.replay) {
      replayHandled.current = null;
      return;
    }
    if (replayHandled.current === search.replay) return;

    const previous = (cardSessionRows ?? []).find((item) => item.id === search.replay);
    if (!previous) return;

    replayHandled.current = search.replay;

    if (!previous.deck) {
      toast.error(t('replayMissing'));
      void navigate({ to: '/tests', search: { type: 'cards', topic: search.topic }, replace: true });
      return;
    }

    const now = new Date().toISOString();
    const next: CardSession = {
      ...previous,
      id: crypto.randomUUID(),
      status: 'created',
      startedAt: now,
      completedAt: now,
      durationSec: 0,
      cardCount: 0,
      correctCount: 0,
      score: 0,
      answers: [],
      deck: previous.deck,
    };

    void cardSessions
      .insert(next)
      .when('settled')
      .then(() =>
        navigate({
          to: '/tests',
          search: { type: 'cards', topic: previous.topicIds[0] ?? search.topic, session: next.id },
          replace: true,
        }),
      );
  }, [cardSessionRows, cardSessions, navigate, search.replay, search.topic, t]);

  useEffect(() => {
    if (searchTopicId) {
      setSelectedTopicId(searchTopicId);
      setMode('topic');
    }
  }, [searchTopicId]);

  // Keep the chosen topic in the URL so switching the test type keeps it.
  useEffect(() => {
    if (search.session || search.replay || searchTopicId || !selectedTopicId) return;

    void navigate({
      to: '/tests',
      search: { type: 'cards', topic: selectedTopicId },
      replace: true,
      resetScroll: false,
    });
  }, [navigate, search.replay, search.session, searchTopicId, selectedTopicId]);

  useEffect(() => {
    onRunningChange?.(phase !== 'setup');
  }, [onRunningChange, phase]);

  useEffect(() => {
    return () => onRunningChange?.(false);
  }, [onRunningChange]);

  useEffect(() => {
    if (topic) setLevel(topic.level);
  }, [topic]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    void navigate({
      to: '/tests',
      search: { type: 'cards', topic: topicId },
      replace: true,
      resetScroll: false,
    });
  };

  const openRecentSession = (session: CardSession) => {
    if (session.status === 'completed') {
      void navigate({ params: { sessionId: session.id }, to: '/progress/cards/$sessionId' });
      return;
    }

    void navigate({ search: { type: 'cards', topic: session.topicIds[0], session: session.id }, to: '/tests' });
  };

  const runGeneration = async (topics: TopicConfig[], settings: CardGenerationSettings, deckMode: CardDeckMode) => {
    if (!appSettings) return;

    try {
      setError(null);
      setBusy(true);
      if (!providerReady) throw new AiServiceError('missing_config', 'Provider is not configured');
      if (!navigator.onLine) throw new AiServiceError('network_cors', 'Offline');
      if (topics.length === 0) throw new AiServiceError('missing_config', 'No topics selected');

      const config = toProviderConfig(appSettings);
      const controller = new AbortController();
      abortRef.current = controller;
      const startedAt = new Date().toISOString();
      const generated = await generateCardDeck({
        topics,
        settings,
        mode: deckMode,
        config,
        apiKey,
        signal: controller.signal,
      });

      const createdSession: CardSession = {
        id: crypto.randomUUID(),
        status: 'created',
        mode: deckMode,
        level: settings.level,
        topicIds: [...new Set(generated.cards.map((card) => card.topicId))],
        startedAt,
        completedAt: startedAt,
        durationSec: 0,
        cardCount: 0,
        correctCount: 0,
        score: 0,
        providerLabel: config.providerLabel,
        model: config.model,
        answers: [],
        deck: generated,
      };

      const transaction = cardSessions.insert(createdSession);
      await transaction.when('settled');
      toast.success(t('generate.success'));
      await navigate({
        to: '/tests',
        search: { type: 'cards', topic: createdSession.topicIds[0], session: createdSession.id },
        replace: true,
      });
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') {
        toast.message(t('generate.cancelled'));
        return;
      }
      setError({ code: errorCode(reason), detail: reason instanceof Error ? reason.message : String(reason) });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const handleGenerate = async () => {
    const topics = mode === 'review' ? reviewTopics.map((item) => item.topic) : topic ? [topic] : [];
    const types: CardType[] = typeMode === 'mixed' ? ['fill', 'spot'] : [typeMode];
    const generationLevel = mode === 'review' ? (topics[0]?.level ?? level) : level;

    await runGeneration(
      topics,
      {
        level: generationLevel,
        cardCount,
        types,
        feedbackLanguage: appSettings?.feedbackLanguage ?? 'ru-RU',
      },
      mode,
    );
  };

  const persistAnswer = (answers: CardAnswer[]) => {
    if (!sessionId || !deck || !meta) return;

    const now = new Date();
    const correctCount = answers.filter((answer) => answer.correct).length;

    void cardSessions
      .update(sessionId, (draft) => {
        draft.status = sessionStatus(answers, deck.cards.length);
        draft.answers = [...answers];
        draft.cardCount = answers.length;
        draft.correctCount = correctCount;
        draft.score = Math.round((correctCount / Math.max(1, answers.length)) * 100);
        draft.completedAt = now.toISOString();
        draft.durationSec = Math.max(0, Math.round((now.getTime() - new Date(meta.startedAt).getTime()) / 1000));
      })
      .when('settled')
      .catch((reason: unknown) => {
        toast.error(tCommon('error'), {
          description: reason instanceof Error ? reason.message : String(reason),
        });
      });
  };

  const handleAnswered = (answer: CardAnswer) => {
    const next = [...resultsRef.current, answer];
    resultsRef.current = next;
    persistAnswer(next);
  };

  const finishDeck = async () => {
    if (!deck || !meta || !sessionId || finishingRef.current) return;
    finishingRef.current = true;

    const answers = resultsRef.current;
    const now = new Date();
    const correctCount = answers.filter((answer) => answer.correct).length;

    try {
      await cardSessions
        .update(sessionId, (draft) => {
          draft.status = 'completed';
          draft.answers = answers;
          draft.cardCount = answers.length;
          draft.correctCount = correctCount;
          draft.score = Math.round((correctCount / Math.max(1, answers.length)) * 100);
          draft.completedAt = now.toISOString();
          draft.durationSec = Math.max(0, Math.round((now.getTime() - new Date(meta.startedAt).getTime()) / 1000));
        })
        .when('settled');
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    }

    await navigate({ params: { sessionId }, to: '/progress/cards/$sessionId' });
  };

  const handleNext = () => {
    if (!deck) return;
    if (index + 1 < deck.cards.length) {
      setIndex(index + 1);
      return;
    }
    void finishDeck();
  };

  const handleSetup = () => {
    abortRef.current?.abort();
    setPhase('setup');
    setDeck(null);
    setMeta(null);
    setSessionId(null);
    setIndex(0);
    resultsRef.current = [];
    finishingRef.current = false;
    setError(null);
    void navigate({ to: '/tests', search: { type: 'cards', topic: searchTopicId }, replace: true });
  };

  const selectedSuggestion = suggested.find((item) => item.topic.id === selectedTopicId);
  const suggestedIds = new Set(suggested.map((item) => item.topic.id));
  const showSelectedTopic = Boolean(topic && !suggestedIds.has(topic.id));
  const activeTopic = mode === 'review' ? null : topic;
  const currentCard = deck?.cards[index];
  const topicProgress = progressByTopic.get(topic?.id ?? '');

  return (
    <div className='space-y-6'>
      {phase === 'playing' && currentCard ? (
        <div className='space-y-4'>
          <div className='flex items-center justify-between gap-3'>
            <Button onClick={handleSetup} size='sm' variant='ghost'>
              <X />
              {t('game.exit')}
            </Button>
            <Badge variant='outline'>{meta?.mode === 'review' ? t('mode.review') : t('mode.topic')}</Badge>
          </div>
          <RunProgress
            label={t('game.progress', { current: index + 1, total: deck.cards.length })}
            value={Math.round(((index + 1) / deck.cards.length) * 100)}
          />
          <CardsPlay
            card={currentCard}
            key={currentCard.id}
            number={index + 1}
            onAnswered={handleAnswered}
            onNext={handleNext}
            total={deck?.cards.length ?? 0}
          />
        </div>
      ) : (
        <SetupLayout
          aside={
            <SummaryCard
              description={
                mode === 'review'
                  ? t('review.description')
                  : activeTopic
                    ? localizedText(activeTopic.description, i18n.language)
                    : t('summary.topic')
              }
              icon={Layers}
              title={
                mode === 'review'
                  ? t('summary.review')
                  : activeTopic
                    ? localizedText(activeTopic.title, i18n.language)
                    : t('summary.topic')
              }
            >
              <div className='grid grid-cols-2 gap-3'>
                <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                  <p className='text-xs leading-4 text-muted-foreground'>{t('summary.count')}</p>
                  <p className='text-2xl font-semibold tabular-nums'>
                    {mode === 'review' ? reviewTopics.length : cardCount}
                  </p>
                </div>
                <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                  <p className='text-xs leading-4 text-muted-foreground'>{t('summary.types')}</p>
                  <p className='text-sm font-semibold'>{t(`settings.typesMode.${typeMode}`)}</p>
                </div>
              </div>

              <Separator />

              <div className='space-y-3'>
                <div className='flex flex-wrap items-center gap-2 text-sm'>
                  {mode === 'review' ? (
                    <Badge variant='outline'>{t('summary.reviewTopics', { count: reviewTopics.length })}</Badge>
                  ) : (
                    <>
                      <Badge variant='outline'>{level}</Badge>
                      <MasteryBadge attempts={topicProgress?.count ?? 0} value={topicProgress?.mastery ?? null} />
                    </>
                  )}
                </div>
                {error && <AiErrorNotice code={error.code} detail={error.detail} />}
                <Button
                  className='w-full'
                  disabled={
                    busy || !providerReady || !online || (mode === 'review' ? reviewTopics.length === 0 : !topic)
                  }
                  onClick={() => void handleGenerate()}
                  size='lg'
                >
                  {busy ? <LoaderCircle className='animate-spin' /> : <Play />}
                  {busy ? t('generate.generating') : t('generate.action')}
                </Button>
                {busy ? (
                  <Button className='w-full' onClick={() => abortRef.current?.abort()} size='lg' variant='ghost'>
                    {tCommon('cancel')}
                  </Button>
                ) : null}
                <p className='text-center text-xs leading-5 text-muted-foreground'>{t('generate.hint')}</p>
              </div>
            </SummaryCard>
          }
        >
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Play className='size-4 text-primary' />
                {t('mode.title')}
              </CardTitle>
              <CardDescription>{t('mode.description')}</CardDescription>
              <div className='flex flex-wrap gap-2 pt-2'>
                <Button onClick={() => setMode('topic')} size='sm' variant={mode === 'topic' ? 'default' : 'outline'}>
                  {t('mode.topic')}
                </Button>
                <Button onClick={() => setMode('review')} size='sm' variant={mode === 'review' ? 'default' : 'outline'}>
                  {t('mode.review')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className='space-y-3'>
              {mode === 'topic' ? (
                <>
                  <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
                    <p className='text-xs font-medium tracking-wide text-muted-foreground uppercase'>
                      {t('topic.suggested')}
                    </p>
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
                  {showSelectedTopic && (
                    <div className='space-y-3 pt-1'>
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
                  {selectedSuggestion && <p className='text-xs text-muted-foreground'>{t('topic.selectedHint')}</p>}
                </>
              ) : reviewTopics.length === 0 ? (
                <div className='rounded-2xl border border-dashed p-6 text-center'>
                  <p className='font-medium'>{t('review.empty')}</p>
                  <p className='mt-1 text-sm text-muted-foreground'>{t('review.emptyText')}</p>
                  <Button asChild className='mt-4' variant='outline'>
                    <Link search={{ type: 'test' }} to='/tests'>
                      {t('review.emptyAction')}
                    </Link>
                  </Button>
                </div>
              ) : (
                <>
                  <p className='text-sm text-muted-foreground'>{t('review.description')}</p>
                  {reviewTopics.map((item) => {
                    const cards = cardProgressByTopic.get(item.topic.id);

                    return (
                      <div
                        className='flex items-center justify-between gap-3 rounded-2xl border p-4'
                        key={item.topic.id}
                      >
                        <div className='min-w-0'>
                          <p className='truncate font-medium'>{localizedText(item.topic.title, i18n.language)}</p>
                          <p className='mt-1 text-xs text-muted-foreground'>
                            {cards?.recall === null || cards?.recall === undefined
                              ? t('review.noCards')
                              : t('review.recall', { value: cards.recall })}
                          </p>
                        </div>
                        <div className='flex shrink-0 items-center gap-2'>
                          <Badge variant='outline'>{item.topic.level}</Badge>
                          <MasteryBadge
                            attempts={progressByTopic.get(item.topic.id)?.count ?? 0}
                            value={item.mastery}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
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
            <CardContent className='grid gap-4 sm:grid-cols-2'>
              {mode === 'topic' && (
                <div className='space-y-2'>
                  <Label className='flex min-h-10 items-start leading-5' htmlFor='cards-level'>
                    {t('settings.level')}
                  </Label>
                  <Select onValueChange={(value) => setLevel(value as TopicLevel)} value={level}>
                    <SelectTrigger id='cards-level'>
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
              )}
              <div className='space-y-2'>
                <Label className='flex min-h-10 items-start leading-5'>{t('settings.count')}</Label>
                <NumberStepper
                  decreaseLabel={tCommon('decrease')}
                  increaseLabel={tCommon('increase')}
                  label={t('settings.count')}
                  max={MAX_CARD_COUNT}
                  min={MIN_CARD_COUNT}
                  onChange={setCardCount}
                  value={cardCount}
                />
              </div>
              <div className='space-y-2 sm:col-span-2'>
                <Label>{t('settings.types')}</Label>
                <div className='flex flex-wrap gap-2'>
                  {(['mixed', 'fill', 'spot'] as const).map((item) => (
                    <Button
                      key={item}
                      onClick={() => setTypeMode(item)}
                      size='sm'
                      variant={typeMode === item ? 'default' : 'outline'}
                    >
                      {t(`settings.typesMode.${item}`)}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <HistoryCard
            action={
              recentSessions.length > 0 ? (
                <Button asChild size='sm' variant='ghost'>
                  <Link to='/progress'>{tCommon('showAll')}</Link>
                </Button>
              ) : undefined
            }
            description={t('recent.description')}
            empty={t('recent.empty')}
            icon={Layers}
            isEmpty={recentSessions.length === 0}
            title={t('recent.title')}
          >
            {recentSessions.map((session) => {
              const totalCards = session.deck?.cards.length ?? session.cardCount;
              const status = fromSessionStatus(session.status);
              const title =
                session.deck?.title ??
                (session.mode === 'review'
                  ? t('mode.review')
                  : session.topicIds
                      .map((topicId) => getTopic(topicId))
                      .filter((item): item is TopicConfig => Boolean(item))
                      .map((item) => localizedText(item.title, i18n.language))
                      .join(', '));

              return (
                <HistoryRow
                  badge={status === 'completed' ? undefined : <ActivityStatusBadge status={status} />}
                  key={session.id}
                  meta={
                    <>
                      {formatDate(session.completedAt, i18n.language, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                      {' · '}
                      {status === 'completed'
                        ? t('summary.cards', { count: session.cardCount })
                        : t('recent.progress', { done: session.cardCount, total: totalCards })}
                    </>
                  }
                  onSelect={() => openRecentSession(session)}
                  title={title}
                  value={
                    status === 'completed' ? (
                      <span className='text-sm font-semibold tabular-nums'>{session.score}%</span>
                    ) : undefined
                  }
                />
              );
            })}
          </HistoryCard>
        </SetupLayout>
      )}
    </div>
  );
}
