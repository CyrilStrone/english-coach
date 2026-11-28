import { MasteryBadge } from '@local/components/mastery-badge';
import { NumberStepper } from '@local/components/number-stepper';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Label } from '@local/components/ui/label';
import { Progress } from '@local/components/ui/progress';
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
import { cn, formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowRight, Layers, LoaderCircle, Play, Settings2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { CardsPlay } from './cards-play';
import { CardsResult } from './cards-result';

type CardTypeMode = 'mixed' | 'fill' | 'spot';
type Phase = 'setup' | 'playing' | 'result';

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

export function CardsSetup({ onRunningChange }: { onRunningChange?: (running: boolean) => void }) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'cards' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tAiErrors } = useTranslation('translation', { keyPrefix: 'ai.errors' });
  const { settings: settingsCollection, attempts, cardSessions } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings: settingsCollection }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: cardSessionRows } = useLiveQuery((q) => q.from({ cardSession: cardSessions }));
  const search = useSearch({ strict: false }) as { topic?: string; replay?: string };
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
  const [completed, setCompleted] = useState<CardSession | null>(null);
  const [resumeSessionId, setResumeSessionId] = useState<string | null>(null);
  const resultsRef = useRef<CardAnswer[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const finishingRef = useRef(false);
  const exitingRef = useRef(false);
  const replayHandled = useRef<string | null>(null);

  useEffect(() => {
    if (!search.replay) {
      replayHandled.current = null;
      return;
    }
    if (replayHandled.current === search.replay) return;

    const session = (cardSessionRows ?? []).find((item) => item.id === search.replay);
    if (!session) return;

    replayHandled.current = search.replay;

    if (!session.deck) {
      toast.error(t('replayMissing'));
      void navigate({ to: '/tests', search: { type: 'cards', topic: search.topic }, replace: true });
      return;
    }

    const topics = session.topicIds
      .map((topicId) => getTopic(topicId))
      .filter((item): item is TopicConfig => Boolean(item));
    const types = [...new Set(session.deck.cards.map((card) => card.type))] as CardType[];
    const firstTopic = topics[0];
    const resumable = session.status !== 'completed';
    const resumeAt = resumable ? Math.min(session.answers.length, Math.max(0, session.deck.cards.length - 1)) : 0;

    setMode(session.mode);
    if (firstTopic) setSelectedTopicId(firstTopic.id);
    setDeck(session.deck);
    setMeta({
      mode: session.mode,
      settings: {
        level: session.level,
        cardCount: session.deck.cards.length,
        types,
        feedbackLanguage: appSettings?.feedbackLanguage ?? 'ru-RU',
      },
      topics,
      startedAt: new Date().toISOString(),
      providerLabel: session.providerLabel,
      model: session.model,
    });
    resultsRef.current = resumeAt > 0 ? [...session.answers] : [];
    setResumeSessionId(resumable ? session.id : null);
    finishingRef.current = false;
    setIndex(resumeAt);
    setCompleted(null);
    setError(null);
    setPhase('playing');

    void navigate({
      to: '/tests',
      search: { type: 'cards', topic: firstTopic?.id ?? search.topic },
      replace: true,
      resetScroll: false,
    });
  }, [appSettings?.feedbackLanguage, cardSessionRows, navigate, search.replay, search.topic, t]);

  useEffect(() => {
    if (searchTopicId) {
      setSelectedTopicId(searchTopicId);
      setMode('topic');
    }
  }, [searchTopicId]);

  // Keep the chosen topic in the URL so switching the test type keeps it.
  useEffect(() => {
    if (search.replay || searchTopicId || !selectedTopicId) return;

    void navigate({
      to: '/tests',
      search: { type: 'cards', topic: selectedTopicId },
      replace: true,
      resetScroll: false,
    });
  }, [navigate, search.replay, searchTopicId, selectedTopicId]);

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

    void navigate({ search: { replay: session.id, type: 'cards' }, to: '/tests' });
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

      resultsRef.current = [];
      finishingRef.current = false;
      setResumeSessionId(null);
      setIndex(0);
      setCompleted(null);
      setDeck(generated);
      setMeta({
        mode: deckMode,
        settings,
        topics,
        startedAt,
        providerLabel: config.providerLabel,
        model: config.model,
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

      try {
        const transaction = cardSessions.insert(createdSession);
        await transaction.when('settled');
        setResumeSessionId(createdSession.id);
      } catch (reason) {
        toast.error(tCommon('error'), {
          description: reason instanceof Error ? reason.message : String(reason),
        });
      }

      setPhase('playing');
      toast.success(t('generate.success'));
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

  const handleAgain = () => {
    if (!deck || !meta) return;

    resultsRef.current = [];
    finishingRef.current = false;
    setResumeSessionId(null);
    setIndex(0);
    setCompleted(null);
    setMeta({ ...meta, startedAt: new Date().toISOString() });
    setPhase('playing');
  };

  const handleAnswered = (answer: CardAnswer) => {
    resultsRef.current = [...resultsRef.current, answer];
  };

  const finishDeck = async () => {
    if (!deck || !meta || finishingRef.current) return;
    finishingRef.current = true;

    const answers = resultsRef.current;
    const now = new Date();
    const correctCount = answers.filter((answer) => answer.correct).length;
    const session: CardSession = {
      id: resumeSessionId ?? crypto.randomUUID(),
      status: 'completed',
      mode: meta.mode,
      level: meta.settings.level,
      topicIds: [...new Set(answers.map((answer) => answer.topicId))],
      startedAt: meta.startedAt,
      completedAt: now.toISOString(),
      durationSec: Math.max(0, Math.round((now.getTime() - new Date(meta.startedAt).getTime()) / 1000)),
      cardCount: answers.length,
      correctCount,
      score: Math.round((correctCount / Math.max(1, answers.length)) * 100),
      providerLabel: meta.providerLabel,
      model: meta.model,
      answers,
      deck,
    };

    try {
      const existing = resumeSessionId ? cardSessions.get(resumeSessionId) : null;
      const transaction = existing
        ? cardSessions.update(session.id, (draft) => {
            Object.assign(draft, session);
          })
        : cardSessions.insert(session);
      await transaction.when('settled');
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    }

    setResumeSessionId(null);
    setCompleted(session);
    setPhase('result');
  };

  const handleNext = () => {
    if (!deck) return;
    if (index + 1 < deck.cards.length) {
      setIndex(index + 1);
      return;
    }
    void finishDeck();
  };

  const savePartial = async () => {
    if (phase !== 'playing' || !deck || !meta || finishingRef.current) return;

    const answers = resultsRef.current;
    if (answers.length === 0) return;

    const now = new Date();
    const allAnswered = answers.length >= deck.cards.length;
    const correctCount = answers.filter((answer) => answer.correct).length;
    const session: CardSession = {
      id: resumeSessionId ?? crypto.randomUUID(),
      status: allAnswered ? 'completed' : 'incomplete',
      mode: meta.mode,
      level: meta.settings.level,
      topicIds: [...new Set(answers.map((answer) => answer.topicId))],
      startedAt: meta.startedAt,
      completedAt: now.toISOString(),
      durationSec: Math.max(0, Math.round((now.getTime() - new Date(meta.startedAt).getTime()) / 1000)),
      cardCount: answers.length,
      correctCount,
      score: Math.round((correctCount / Math.max(1, answers.length)) * 100),
      providerLabel: meta.providerLabel,
      model: meta.model,
      answers: [...answers],
      deck,
    };

    try {
      const existing = cardSessions.get(session.id);
      const transaction = existing
        ? cardSessions.update(session.id, (draft) => {
            Object.assign(draft, session);
          })
        : cardSessions.insert(session);
      await transaction.when('settled');
      toast.success(t('progressSaved'));
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    }
  };

  const handleSetup = async () => {
    if (exitingRef.current) return;
    exitingRef.current = true;

    try {
      await savePartial();
    } finally {
      exitingRef.current = false;
    }

    setPhase('setup');
    setDeck(null);
    setCompleted(null);
    setResumeSessionId(null);
    setIndex(0);
    resultsRef.current = [];
    finishingRef.current = false;
    setError(null);
  };

  const selectedSuggestion = suggested.find((item) => item.topic.id === selectedTopicId);
  const activeTopic = mode === 'review' ? null : topic;
  const currentCard = deck?.cards[index];

  return (
    <div className='space-y-6'>
      {phase === 'playing' && currentCard ? (
        <div className='mx-auto max-w-3xl space-y-4'>
          <div className='flex items-center justify-between gap-3'>
            <Button onClick={handleSetup} size='sm' variant='ghost'>
              <X />
              {t('game.exit')}
            </Button>
            <Badge variant='outline'>{meta?.mode === 'review' ? t('mode.review') : t('mode.topic')}</Badge>
          </div>
          <Progress value={((index + 1) / (deck?.cards.length ?? 1)) * 100} />
          <CardsPlay
            card={currentCard}
            key={currentCard.id}
            number={index + 1}
            onAnswered={handleAnswered}
            onNext={handleNext}
            total={deck?.cards.length ?? 0}
          />
        </div>
      ) : phase === 'result' && completed ? (
        <div className='space-y-4'>
          {error && (
            <div className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
              <p className='font-medium'>{t('generate.action')}</p>
              <p className='mt-1 text-xs'>{tAiErrors(error.code)}</p>
              {error.detail && <p className='mt-1 line-clamp-3 font-mono text-[11px] opacity-75'>{error.detail}</p>}
            </div>
          )}
          <CardsResult busy={busy} onAgain={handleAgain} onSetup={handleSetup} session={completed} />
        </div>
      ) : (
        <div className='grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
          <div className='min-w-0 space-y-6'>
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
                  <Button
                    onClick={() => setMode('review')}
                    size='sm'
                    variant={mode === 'review' ? 'default' : 'outline'}
                  >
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
                      <button
                        aria-pressed={item.topic.id === selectedTopicId}
                        className={cn(
                          'w-full rounded-2xl border p-4 text-left transition-colors',
                          item.topic.id === selectedTopicId
                            ? 'border-primary/50 bg-accent/40 shadow-sm'
                            : 'hover:border-primary/30 hover:bg-accent/20',
                        )}
                        key={item.topic.id}
                        onClick={() => handleSelectTopic(item.topic.id)}
                        type='button'
                      >
                        <div className='flex items-start justify-between gap-3'>
                          <div>
                            <p className='font-medium'>{localizedText(item.topic.title, i18n.language)}</p>
                            <p className='mt-1 text-sm leading-6 text-muted-foreground'>
                              {localizedText(item.topic.description, i18n.language)}
                            </p>
                          </div>
                          <div className='flex shrink-0 flex-col items-end gap-2'>
                            <Badge variant='outline'>{item.topic.level}</Badge>
                            <MasteryBadge attempts={item.count} value={item.mastery} />
                          </div>
                        </div>
                      </button>
                    ))}
                    {selectedSuggestion && <p className='text-xs text-muted-foreground'>{t('topic.selectedHint')}</p>}
                  </>
                ) : reviewTopics.length === 0 ? (
                  <div className='rounded-2xl border border-dashed p-6 text-center'>
                    <p className='font-medium'>{t('review.empty')}</p>
                    <p className='mt-1 text-sm text-muted-foreground'>{t('review.emptyText')}</p>
                    <Button asChild className='mt-4' variant='outline'>
                      <Link to='/tests' search={{ type: 'test' }}>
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

            <Card>
              <CardHeader>
                <CardTitle>{t('recent.title')}</CardTitle>
              </CardHeader>
              <CardContent>
                {recentSessions.length === 0 ? (
                  <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                    {t('recent.empty')}
                  </p>
                ) : (
                  <div className='divide-y'>
                    {recentSessions.map((session) => {
                      const notCompleted = session.status !== 'completed';
                      const totalCards = session.deck?.cards.length ?? session.cardCount;
                      const statusLabel =
                        session.status === 'created'
                          ? t('recent.created')
                          : session.status === 'incomplete'
                            ? t('recent.incomplete')
                            : t('recent.completed');

                      return (
                        <button
                          className='flex w-full items-center justify-between gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:text-primary'
                          key={session.id}
                          onClick={() => openRecentSession(session)}
                          type='button'
                        >
                          <span className='min-w-0'>
                            <span className='flex items-center gap-2'>
                              <span className='truncate text-sm font-medium'>
                                {session.deck?.title ??
                                  (session.mode === 'review' ? t('mode.review') : session.topicIds.join(', '))}
                              </span>
                              <Badge
                                variant={
                                  session.status === 'completed'
                                    ? 'success'
                                    : session.status === 'incomplete'
                                      ? 'warning'
                                      : 'outline'
                                }
                              >
                                {statusLabel}
                              </Badge>
                            </span>
                            <span className='mt-0.5 block text-xs text-muted-foreground'>
                              {formatDate(session.completedAt, i18n.language, {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                              {' · '}
                              {notCompleted
                                ? t('recent.progress', { done: session.cardCount, total: totalCards })
                                : `${session.score}%`}
                            </span>
                          </span>
                          <ArrowRight className='size-4 shrink-0 text-muted-foreground' />
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className='space-y-6 lg:sticky lg:top-8 lg:self-start'>
            <Card className='overflow-hidden'>
              <div className='surface-grid h-24 bg-gradient-to-br from-accent via-card to-card' />
              <CardHeader className='-mt-14'>
                <div className='mb-3 flex size-14 items-center justify-center rounded-2xl border bg-card shadow-sm'>
                  <Layers className='size-6 text-primary' />
                </div>
                <CardTitle>
                  {mode === 'review'
                    ? t('summary.review')
                    : activeTopic
                      ? localizedText(activeTopic.title, i18n.language)
                      : t('summary.topic')}
                </CardTitle>
                <CardDescription>
                  {mode === 'review'
                    ? t('summary.reviewTopics', { count: reviewTopics.length })
                    : t('summary.cards', { count: cardCount })}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-5'>
                <div className='grid grid-cols-2 gap-3'>
                  <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                    <p className='text-xs leading-4 text-muted-foreground'>{t('summary.count')}</p>
                    <p className='text-2xl font-semibold tabular-nums'>{cardCount}</p>
                  </div>
                  <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                    <p className='text-xs leading-4 text-muted-foreground'>{t('summary.types')}</p>
                    <p className='text-sm font-semibold'>{t(`settings.typesMode.${typeMode}`)}</p>
                  </div>
                </div>

                <Separator />

                {error && (
                  <div className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'>
                    <p className='font-medium'>{t('generate.action')}</p>
                    <p className='mt-1 text-xs'>{tAiErrors(error.code)}</p>
                    {error.detail && (
                      <p className='mt-1 line-clamp-3 font-mono text-[11px] opacity-75'>{error.detail}</p>
                    )}
                  </div>
                )}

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
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
