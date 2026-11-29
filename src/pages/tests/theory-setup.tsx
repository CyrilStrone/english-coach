import { ActivityStatusBadge } from '@local/components/activity-status-badge';
import { AiErrorNotice } from '@local/components/ai-error-notice';
import { HistoryCard, HistoryEmpty, HistoryRow } from '@local/components/history-row';
import { MasteryBadge } from '@local/components/mastery-badge';
import { RunProgress } from '@local/components/run-progress';
import { SetupLayout } from '@local/components/setup-layout';
import { SummaryCard } from '@local/components/summary-card';
import { TopicOptionCard } from '@local/components/topic-option-card';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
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
import { Textarea } from '@local/components/ui/textarea';
import { useOnlineStatus } from '@local/core/hooks/use-online-status';
import { fromSessionStatus } from '@local/features/activity/activity.status';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { buildTopicProgress } from '@local/features/progress/progress';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { getTopicTheory } from '@local/features/theory/theory.registry';
import { splitTheorySections, type TheorySection } from '@local/features/theory/theory.sections';
import { TheoryMarkdown } from '@local/features/theory/theory-markdown';
import { RuleTaskCard } from '@local/features/theory-drills/rule-task';
import {
  gradeTheoryCloze,
  gradeTheoryRule,
  gradeTheoryTransform,
  normalizeTheoryAnswer,
} from '@local/features/theory-drills/theory-drill.grading';
import {
  THEORY_DRILL_PROMPT_VERSION,
  THEORY_DRILL_RECOMMENDED_TASKS,
} from '@local/features/theory-drills/theory-drill.prompts';
import type { TheorySession, TheoryTask, TheoryTaskResult } from '@local/features/theory-drills/theory-drill.schema';
import {
  evaluateTheoryExplanation,
  generateTheoryDrill,
  theoryDrillId,
} from '@local/features/theory-drills/theory-drill.service';
import { getTopic, TOPICS } from '@local/features/topics/topics.registry';
import { TOPIC_LEVELS } from '@local/features/topics/topics.schema';
import { cn, formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Brain, CheckCircle2, ChevronDown, CircleAlert, LoaderCircle, Play, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

type Phase = 'setup' | 'playing';

function errorCode(error: unknown) {
  return asAiErrorCode(error instanceof AiServiceError ? error.code : 'unknown');
}

export function TheorySetup({ onRunningChange }: { onRunningChange?: (running: boolean) => void }) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theoryDrill' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tAiErrors } = useTranslation('translation', { keyPrefix: 'ai.errors' });
  const { settings: settingsCollection, attempts, theoryDrills, theorySessions } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings: settingsCollection }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: drillRows } = useLiveQuery((q) => q.from({ theoryDrill: theoryDrills }));
  const { data: sessionRows } = useLiveQuery((q) => q.from({ theorySession: theorySessions }));
  const search = useSearch({ strict: false }) as { topic?: string; session?: string; replay?: string; start?: string };
  const navigate = useNavigate();
  const online = useOnlineStatus();

  const searchTopicId = search.topic && getTopic(search.topic) ? search.topic : undefined;
  const appSettings = settingsRows?.find((row) => row.id === 'app') ?? null;
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  const [selectedTopicId, setSelectedTopicId] = useState(searchTopicId ?? TOPICS[0]?.id ?? '');
  const topic = getTopic(selectedTopicId) ?? TOPICS[0];
  const language = i18n.language.toLowerCase().startsWith('ru') ? 'ru-RU' : 'en-US';
  const feedbackLanguage = appSettings?.feedbackLanguage ?? 'ru-RU';
  const sections = useMemo(
    () => (topic ? splitTheorySections(getTopicTheory(topic.id, i18n.language)) : []),
    [i18n.language, topic],
  );
  const topicProgress = useMemo(
    () => buildTopicProgress(TOPICS, attemptRows ?? []).find((item) => item.topic.id === topic?.id),
    [attemptRows, topic?.id],
  );

  const [phase, setPhase] = useState<Phase>('setup');
  const [activeSection, setActiveSection] = useState<TheorySection | null>(null);
  const [activeTasks, setActiveTasks] = useState<TheoryTask[]>([]);
  const [activeProvider, setActiveProvider] = useState<{ providerLabel: string; model: string } | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [results, setResults] = useState<TheoryTaskResult[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<TheoryTaskResult | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [ruleAnswers, setRuleAnswers] = useState<Record<string, string>>({});
  const [answerText, setAnswerText] = useState('');
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: AiErrorCode; detail?: string } | null>(null);
  const [showTheory, setShowTheory] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const loadedSessionRef = useRef<string | null>(null);
  const replayHandledRef = useRef<string | null>(null);
  const startedSectionRef = useRef<string | null>(null);

  useEffect(() => {
    if (searchTopicId) setSelectedTopicId(searchTopicId);
  }, [searchTopicId]);

  // Keep the chosen topic in the URL so switching the test type keeps it.
  useEffect(() => {
    if (searchTopicId || search.session || search.replay || search.start || !selectedTopicId) return;

    void navigate({
      to: '/tests',
      search: { type: 'theory', topic: selectedTopicId },
      replace: true,
      resetScroll: false,
    });
  }, [navigate, search.replay, search.session, search.start, searchTopicId, selectedTopicId]);

  useEffect(() => {
    onRunningChange?.(phase !== 'setup');
  }, [onRunningChange, phase]);

  useEffect(() => {
    return () => onRunningChange?.(false);
  }, [onRunningChange]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const topicSessions = useMemo(
    () =>
      [...(sessionRows ?? [])]
        .filter((session) => session.topicId === topic?.id)
        .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()),
    [sessionRows, topic?.id],
  );

  const latestBySection = useMemo(() => {
    const map = new Map<string, TheorySession>();
    for (const session of topicSessions) {
      if (!map.has(session.sectionId)) map.set(session.sectionId, session);
    }
    return map;
  }, [topicSessions]);

  const completedSections = sections.filter(
    (section) => latestBySection.get(section.id)?.status === 'completed',
  ).length;
  const canStart = Boolean(topic) && providerReady && online && !busy;

  const sectionForSession = (session: TheorySession): TheorySection =>
    sections.find((section) => section.id === session.sectionId) ?? {
      hash: '',
      id: session.sectionId,
      order: 0,
      text: '',
      title: session.sectionTitle,
    };

  const hydrateSession = (session: TheorySession) => {
    setActiveSection(sectionForSession(session));
    setActiveTasks(session.tasks);
    setActiveProvider({ model: session.model, providerLabel: session.providerLabel });
    setResults(session.results);
    setTaskIndex(Math.min(session.results.length, Math.max(0, session.tasks.length - 1)));
    setActiveSessionId(session.id);
    setStartedAt(session.startedAt);
    setCurrentResult(null);
    setSelectedOption(null);
    setRuleAnswers({});
    setAnswerText('');
    setError(null);
    setShowTheory(false);
    setPhase('playing');
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: restores a run once per session id
  useEffect(() => {
    if (!search.session) {
      loadedSessionRef.current = null;
      return;
    }
    if (loadedSessionRef.current === search.session) return;

    const session = (sessionRows ?? []).find((item) => item.id === search.session);
    if (!session) return;

    loadedSessionRef.current = search.session;

    if (session.status === 'completed') {
      void navigate({ params: { sessionId: session.id }, to: '/progress/theory/$sessionId', replace: true });
      return;
    }

    hydrateSession(session);
  }, [navigate, search.session, sessionRows]);

  useEffect(() => {
    if (!search.replay) {
      replayHandledRef.current = null;
      return;
    }
    if (replayHandledRef.current === search.replay) return;

    const previous = (sessionRows ?? []).find((item) => item.id === search.replay);
    if (!previous) return;

    replayHandledRef.current = search.replay;

    const now = new Date().toISOString();
    const next: TheorySession = {
      ...previous,
      id: crypto.randomUUID(),
      status: 'created',
      startedAt: now,
      completedAt: now,
      durationSec: 0,
      score: 0,
      correctCount: 0,
      results: [],
    };

    void theorySessions
      .insert(next)
      .when('settled')
      .then(() =>
        navigate({
          to: '/tests',
          search: { type: 'theory', topic: previous.topicId, session: next.id },
          replace: true,
        }),
      );
  }, [navigate, search.replay, sessionRows, theorySessions]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: one-shot start intent from the URL
  useEffect(() => {
    if (!search.start || startedSectionRef.current === search.start || phase !== 'setup' || !topic || !canStart) return;

    const section = sections.find((item) => item.id === search.start);
    if (!section) return;

    startedSectionRef.current = search.start;
    void startSection(section);
  }, [canStart, phase, search.start, sections, topic]);

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    void navigate({
      to: '/tests',
      search: { type: 'theory', topic: topicId },
      replace: true,
    });
  };

  const resetRun = () => {
    setPhase('setup');
    setActiveSection(null);
    setActiveTasks([]);
    setActiveProvider(null);
    setActiveSessionId(null);
    setTaskIndex(0);
    setResults([]);
    setCurrentResult(null);
    setError(null);
    loadedSessionRef.current = null;
  };

  const beginRun = async (section: TheorySection, tasks: TheoryTask[], providerLabel: string, model: string) => {
    if (!topic) return null;

    const startedAtValue = new Date().toISOString();
    const session: TheorySession = {
      id: crypto.randomUUID(),
      status: 'created',
      topicId: topic.id,
      language,
      feedbackLanguage,
      sectionId: section.id,
      sectionTitle: section.title,
      startedAt: startedAtValue,
      completedAt: startedAtValue,
      durationSec: 0,
      score: 0,
      correctCount: 0,
      taskCount: tasks.length,
      providerLabel,
      model,
      tasks,
      results: [],
    };

    try {
      await theorySessions.insert(session).when('settled');
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
      return null;
    }

    setActiveSection(section);
    setActiveTasks(tasks);
    setActiveProvider({ providerLabel, model });
    setResults([]);
    setTaskIndex(0);
    setActiveSessionId(session.id);
    setStartedAt(startedAtValue);
    setCurrentResult(null);
    setSelectedOption(null);
    setRuleAnswers({});
    setAnswerText('');
    setError(null);
    setShowTheory(false);

    await navigate({ to: '/tests', search: { type: 'theory', topic: topic.id, session: session.id }, replace: true });
    return session.id;
  };

  const startSection = async (section: TheorySection) => {
    if (!topic || !appSettings) return;

    setPhase('playing');
    setActiveSection(section);
    setActiveTasks([]);
    setActiveProvider(null);
    setResults([]);
    setTaskIndex(0);
    setActiveSessionId(null);
    setCurrentResult(null);
    setSelectedOption(null);
    setRuleAnswers({});
    setAnswerText('');
    setStartedAt(null);
    setError(null);
    setShowTheory(false);

    const id = theoryDrillId({ feedbackLanguage, language, sectionId: section.id, topicId: topic.id });
    const cached = drillRows?.find((drill) => drill.id === id);

    if (cached && cached.sectionHash === section.hash && cached.promptVersion === THEORY_DRILL_PROMPT_VERSION) {
      await beginRun(section, cached.tasks, cached.providerLabel, cached.model);
      return;
    }

    try {
      setBusy(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const generated = await generateTheoryDrill({
        apiKey,
        config: toProviderConfig(appSettings),
        feedbackLanguage,
        language,
        section,
        signal: controller.signal,
        topic,
      });

      const existing = theoryDrills.get(generated.id);
      if (existing) {
        const transaction = theoryDrills.update(generated.id, (draft) => {
          Object.assign(draft, generated);
        });
        await transaction.when('settled');
      } else {
        const transaction = theoryDrills.insert(generated);
        await transaction.when('settled');
      }

      await beginRun(section, generated.tasks, generated.providerLabel, generated.model);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      setError({ code: errorCode(reason), detail: reason instanceof Error ? reason.message : String(reason) });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const persistProgress = async (finalResults: TheoryTaskResult[]): Promise<TheorySession | null> => {
    if (!topic || !activeSection || finalResults.length === 0) return null;

    const now = new Date();
    const completedNow = finalResults.length >= activeTasks.length;
    const score = Math.round(finalResults.reduce((sum, result) => sum + result.score, 0) / finalResults.length);
    const session: TheorySession = {
      id: activeSessionId ?? crypto.randomUUID(),
      status: completedNow ? 'completed' : 'incomplete',
      topicId: topic.id,
      language,
      feedbackLanguage,
      sectionId: activeSection.id,
      sectionTitle: activeSection.title,
      startedAt: startedAt ?? now.toISOString(),
      completedAt: now.toISOString(),
      durationSec: startedAt ? Math.max(0, Math.round((now.getTime() - new Date(startedAt).getTime()) / 1000)) : 0,
      score,
      correctCount: finalResults.filter((result) => result.correct).length,
      taskCount: activeTasks.length,
      providerLabel: activeProvider?.providerLabel ?? (appSettings ? toProviderConfig(appSettings).providerLabel : ''),
      model: activeProvider?.model ?? appSettings?.model ?? '',
      tasks: activeTasks,
      results: finalResults,
    };

    try {
      const existing = theorySessions.get(session.id);
      if (existing) {
        await theorySessions
          .update(session.id, (draft) => {
            Object.assign(draft, session);
          })
          .when('settled');
      } else {
        await theorySessions.insert(session).when('settled');
      }
      setActiveSessionId(session.id);
      return session;
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
      return null;
    }
  };

  const continueSession = (session: TheorySession) => {
    hydrateSession(session);
    void navigate({
      to: '/tests',
      search: { type: 'theory', topic: session.topicId, session: session.id },
      replace: true,
    });
  };

  const replaySession = (session: TheorySession) => {
    void navigate({ to: '/tests', search: { type: 'theory', topic: session.topicId, replay: session.id } });
  };

  const startWholeTopic = () => {
    const next = sections.find((section) => latestBySection.get(section.id)?.status !== 'completed') ?? sections[0];
    if (next) void startSection(next);
  };

  const exitRun = async () => {
    abortRef.current?.abort();

    const finalResults = currentResult ? [...results, currentResult] : results;
    if (finalResults.length > 0) {
      const saved = await persistProgress(finalResults);
      if (saved) toast.success(t('session.saved'));
    }

    resetRun();
    void navigate({ to: '/tests', search: { type: 'theory', topic: topic?.id }, replace: true });
  };

  const submitAnswer = async () => {
    const task = activeTasks[taskIndex];
    if (!task || currentResult) return;

    if (task.type === 'cloze') {
      if (!selectedOption) return;
      setCurrentResult(gradeTheoryCloze(task, selectedOption));
      return;
    }

    if (task.type === 'rule') {
      if (!task.blanks.every((blank) => ruleAnswers[blank.id])) return;
      setCurrentResult(gradeTheoryRule(task, ruleAnswers));
      return;
    }

    if (!answerText.trim()) return;

    if (task.type === 'transform') {
      setCurrentResult(gradeTheoryTransform(task, answerText));
      return;
    }

    if (task.type !== 'explain') return;
    if (!topic || !activeSection || !appSettings) return;

    try {
      setBusy(true);
      setError(null);
      const controller = new AbortController();
      abortRef.current = controller;
      const evaluation = await evaluateTheoryExplanation({
        answer: answerText,
        apiKey,
        config: toProviderConfig(appSettings),
        feedbackLanguage,
        keyPoints: task.keyPoints,
        question: task.prompt,
        sectionText: activeSection.text,
        sectionTitle: activeSection.title,
        signal: controller.signal,
        topic,
      });

      setCurrentResult({
        taskId: task.id,
        type: 'explain',
        given: answerText,
        correct: evaluation.score >= 60,
        score: evaluation.score,
        expected: '',
        explanation: null,
        missingPoints: evaluation.missing,
        coveredPoints: evaluation.covered,
        comment: evaluation.comment,
        blanks: [],
      });
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      toast.error(t('session.error'), {
        description: tAiErrors(errorCode(reason)),
      });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const goNextTask = async () => {
    if (!currentResult) return;

    const nextResults = [...results, currentResult];
    setResults(nextResults);
    setBusy(true);

    try {
      const saved = await persistProgress(nextResults);

      if (taskIndex + 1 < activeTasks.length) {
        setTaskIndex(taskIndex + 1);
        setCurrentResult(null);
        setSelectedOption(null);
        setRuleAnswers({});
        setAnswerText('');
        return;
      }

      if (saved) {
        await navigate({ params: { sessionId: saved.id }, to: '/progress/theory/$sessionId' });
      }
    } finally {
      setBusy(false);
    }
  };

  const activeTask = activeTasks[taskIndex];
  const activeTaskReady = activeTask
    ? activeTask.type === 'cloze'
      ? Boolean(selectedOption)
      : activeTask.type === 'rule'
        ? activeTask.blanks.every((blank) => Boolean(ruleAnswers[blank.id]))
        : answerText.trim().length > 0
    : false;

  if (phase === 'playing') {
    return (
      <div className='space-y-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <Button onClick={() => void exitRun()} size='sm' variant='ghost' type='button'>
            <X />
            {t('session.exit')}
          </Button>
          <Badge variant='outline'>{t('session.single')}</Badge>
        </div>

        {activeTasks.length > 0 && (
          <RunProgress
            label={t('session.task', { current: taskIndex + 1, total: activeTasks.length })}
            value={Math.round(((taskIndex + 1) / activeTasks.length) * 100)}
          />
        )}

        {busy && activeTasks.length === 0 ? (
          <Card>
            <CardContent className='flex flex-col items-center gap-3 py-12 text-center'>
              <LoaderCircle className='size-6 animate-spin text-primary' />
              <p className='text-sm text-muted-foreground'>{t('session.generating')}</p>
              <Button onClick={() => void exitRun()} type='button' variant='ghost'>
                {tCommon('cancel')}
              </Button>
            </CardContent>
          </Card>
        ) : error ? (
          <div className='space-y-3'>
            <AiErrorNotice
              actions={
                <Button onClick={() => void exitRun()} type='button' size='sm' variant='outline'>
                  {t('session.back')}
                </Button>
              }
              code={error.code}
              detail={error.detail}
              title={t('session.error')}
            />
          </div>
        ) : activeTask ? (
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Brain className='size-4 text-primary' />
                {activeSection?.title}
              </CardTitle>
              <CardDescription>
                {t('session.task', { current: taskIndex + 1, total: activeTasks.length })}
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <Collapsible onOpenChange={setShowTheory} open={showTheory}>
                <CollapsibleTrigger asChild>
                  <Button className='w-full justify-between' type='button' variant='outline'>
                    {showTheory ? t('session.hideTheory') : t('session.showTheory')}
                    <ChevronDown className={cn('transition-transform', showTheory && 'rotate-180')} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className='mt-3 max-h-80 overflow-y-auto rounded-xl border bg-muted/20 p-4'>
                    <TheoryMarkdown markdown={activeSection?.text ?? ''} />
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {activeTask.type === 'cloze' ? (
                <div className='space-y-3'>
                  <p className='font-serif text-base leading-7'>
                    {activeTask.sentence.split('{{blank}}').map((part, index) => (
                      <span key={`${activeTask.id}-${index}`}>
                        {part}
                        {index === 0 && (
                          <span className='mx-1 inline-block min-w-16 border-b-2 border-primary/40 align-baseline' />
                        )}
                      </span>
                    ))}
                  </p>
                  <div className='grid gap-2 sm:grid-cols-2'>
                    {activeTask.options.map((option) => {
                      const selected = selectedOption === option;
                      const showCorrect =
                        Boolean(currentResult) &&
                        normalizeTheoryAnswer(option) === normalizeTheoryAnswer(activeTask.answer);
                      const showWrong = Boolean(currentResult) && selected && !currentResult?.correct;

                      return (
                        <button
                          aria-pressed={selected}
                          className={cn(
                            'rounded-xl border px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                            !currentResult && 'hover:border-primary/40 hover:bg-accent/20',
                            selected && !currentResult && 'border-primary/50 bg-accent/40',
                            showCorrect && 'border-success/40 bg-success/5 text-success',
                            showWrong && 'border-destructive/40 bg-destructive/5 text-destructive',
                            currentResult && !showCorrect && !showWrong && 'opacity-60',
                          )}
                          disabled={Boolean(currentResult)}
                          key={option}
                          onClick={() => setSelectedOption(option)}
                          type='button'
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : activeTask.type === 'transform' ? (
                <div className='space-y-3'>
                  <div className='rounded-xl border bg-muted/20 p-3'>
                    <p className='text-xs text-muted-foreground'>{activeTask.instruction}</p>
                    <p className='mt-1 font-serif text-base leading-7'>{activeTask.source}</p>
                  </div>
                  <Textarea
                    disabled={Boolean(currentResult)}
                    onChange={(event) => setAnswerText(event.target.value)}
                    placeholder={t('session.transformPlaceholder')}
                    value={answerText}
                  />
                </div>
              ) : activeTask.type === 'rule' ? (
                <RuleTaskCard
                  answers={ruleAnswers}
                  key={activeTask.id}
                  locked={Boolean(currentResult)}
                  onChange={(blankId, value) =>
                    setRuleAnswers((current) => {
                      const next = { ...current };
                      if (value) next[blankId] = value;
                      else delete next[blankId];
                      return next;
                    })
                  }
                  onReset={() => setRuleAnswers({})}
                  task={activeTask}
                />
              ) : (
                <div className='space-y-3'>
                  <p className='text-sm font-medium'>{activeTask.prompt}</p>
                  <Textarea
                    disabled={Boolean(currentResult)}
                    onChange={(event) => setAnswerText(event.target.value)}
                    placeholder={t('session.explainPlaceholder')}
                    value={answerText}
                  />
                </div>
              )}

              {currentResult && (
                <div
                  className={cn(
                    'rounded-xl border p-3 text-sm',
                    currentResult.correct
                      ? 'border-success/30 bg-success/5'
                      : currentResult.score > 0
                        ? 'border-warning/30 bg-warning/5'
                        : 'border-destructive/30 bg-destructive/5',
                  )}
                >
                  <p
                    className={cn(
                      'flex items-center gap-2 font-medium',
                      currentResult.correct
                        ? 'text-success'
                        : currentResult.score > 0
                          ? 'text-warning'
                          : 'text-destructive',
                    )}
                  >
                    {currentResult.correct ? <CheckCircle2 className='size-4' /> : <CircleAlert className='size-4' />}
                    {currentResult.correct
                      ? t('session.correct')
                      : currentResult.score > 0
                        ? t('session.partial')
                        : t('session.incorrect')}
                  </p>
                  {currentResult.type === 'rule' ? (
                    <div className='mt-2 space-y-1 text-muted-foreground'>
                      <p>
                        {t('session.ruleScore', {
                          correct: currentResult.blanks.filter((blank) => blank.correct).length,
                          total: currentResult.blanks.length,
                        })}
                      </p>
                      {currentResult.blanks
                        .filter((blank) => !blank.correct)
                        .map((blank) => (
                          <p key={blank.blankId}>
                            {blank.given || '—'} → <strong className='text-foreground'>{blank.expected}</strong>
                          </p>
                        ))}
                      {currentResult.explanation && <p className='text-foreground/80'>{currentResult.explanation}</p>}
                    </div>
                  ) : currentResult.type === 'explain' ? (
                    <div className='mt-2 space-y-1 text-muted-foreground'>
                      <p>{t('session.explainScore', { score: currentResult.score })}</p>
                      {currentResult.coveredPoints.length > 0 && (
                        <p>
                          {t('session.covered')}: {currentResult.coveredPoints.join(' · ')}
                        </p>
                      )}
                      {currentResult.missingPoints.length > 0 && (
                        <p>
                          {t('session.missing')}: {currentResult.missingPoints.join(' · ')}
                        </p>
                      )}
                      {currentResult.comment && <p className='text-foreground/80'>{currentResult.comment}</p>}
                    </div>
                  ) : (
                    <div className='mt-2 space-y-1 text-muted-foreground'>
                      {!currentResult.correct && (
                        <p>
                          {t('session.expected')}: <strong className='text-foreground'>{currentResult.expected}</strong>
                        </p>
                      )}
                      {currentResult.explanation && <p>{currentResult.explanation}</p>}
                    </div>
                  )}
                </div>
              )}

              <Button
                className='w-full'
                disabled={busy || (!currentResult && !activeTaskReady)}
                onClick={() => void (currentResult ? goNextTask() : submitAnswer())}
                size='lg'
                type='button'
              >
                {busy ? <LoaderCircle className='animate-spin' /> : null}
                {currentResult
                  ? taskIndex + 1 < activeTasks.length
                    ? t('session.next')
                    : t('session.finish')
                  : t('session.check')}
              </Button>
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <SetupLayout
        aside={
          <SummaryCard
            description={topic ? localizedText(topic.description, i18n.language) : t('setup.title')}
            icon={Brain}
            title={topic ? localizedText(topic.title, i18n.language) : t('setup.title')}
          >
            <div className='grid grid-cols-2 gap-3'>
              <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                <p className='text-xs leading-4 text-muted-foreground'>{t('setup.sections')}</p>
                <p className='text-2xl font-semibold tabular-nums'>
                  {completedSections}/{sections.length}
                </p>
              </div>
              <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-muted/30 p-3'>
                <p className='text-xs leading-4 text-muted-foreground'>{t('setup.recommended')}</p>
                <p className='text-2xl font-semibold tabular-nums'>{THEORY_DRILL_RECOMMENDED_TASKS}</p>
              </div>
            </div>

            <Separator />

            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2 text-sm'>
                <Badge variant='outline'>{topic?.level ?? '—'}</Badge>
                <MasteryBadge attempts={topicProgress?.count ?? 0} value={topicProgress?.mastery ?? null} />
              </div>
              {error && <AiErrorNotice code={error.code} detail={error.detail} />}
              <Button
                className='w-full'
                disabled={!canStart || sections.length === 0}
                onClick={startWholeTopic}
                size='lg'
                type='button'
              >
                {busy ? <LoaderCircle className='animate-spin' /> : <Play />}
                {t('setup.all')}
              </Button>
              <p className='text-center text-xs leading-5 text-muted-foreground'>{t('setup.wholeHint')}</p>
            </div>
          </SummaryCard>
        }
      >
        <Card>
          <CardHeader>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
              <div className='space-y-1.5'>
                <CardTitle className='flex items-center gap-2'>
                  <Brain className='size-4 text-primary' />
                  {t('setup.title')}
                </CardTitle>
                <CardDescription>{t('setup.description', { count: THEORY_DRILL_RECOMMENDED_TASKS })}</CardDescription>
              </div>
              <Select onValueChange={handleSelectTopic} value={selectedTopicId}>
                <SelectTrigger aria-label={t('setup.chooseTopic')} className='w-full sm:w-64' size='sm'>
                  <SelectValue placeholder={t('setup.chooseTopic')} />
                </SelectTrigger>
                <SelectContent>
                  {TOPIC_LEVELS.map((level) => {
                    const levelTopics = TOPICS.filter((item) => item.level === level);
                    if (levelTopics.length === 0) return null;

                    return (
                      <SelectGroup key={level}>
                        <SelectLabel>{level}</SelectLabel>
                        {levelTopics.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {localizedText(item.title, i18n.language)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          {topic && (
            <CardContent>
              <TopicOptionCard
                active
                attempts={topicProgress?.count ?? 0}
                mastery={topicProgress?.mastery ?? null}
                onSelect={() => handleSelectTopic(topic.id)}
                topic={topic}
              />
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('setup.sections')}</CardTitle>
          </CardHeader>
          <CardContent>
            {sections.length === 0 ? (
              <HistoryEmpty icon={Brain}>{t('setup.empty')}</HistoryEmpty>
            ) : (
              <div className='divide-y'>
                {sections.map((section, index) => {
                  const latest = latestBySection.get(section.id);
                  const completed = latest?.status === 'completed';
                  const statusText = !latest
                    ? t('setup.notStarted')
                    : latest.status === 'created'
                      ? t('setup.created')
                      : latest.status === 'incomplete'
                        ? t('setup.incomplete', { done: latest.results.length, total: latest.taskCount })
                        : t('setup.lastScore', { score: latest.score });

                  return (
                    <div
                      className='flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between'
                      key={section.id}
                    >
                      <div className='min-w-0'>
                        <p className='text-sm font-medium'>
                          <span className='mr-2 text-muted-foreground tabular-nums'>{index + 1}.</span>
                          {section.title}
                        </p>
                        <p className='mt-1 text-xs text-muted-foreground'>{statusText}</p>
                      </div>
                      <Button
                        disabled={!latest && !canStart}
                        onClick={() => {
                          if (!latest) {
                            void startSection(section);
                            return;
                          }
                          if (completed) {
                            replaySession(latest);
                            return;
                          }
                          continueSession(latest);
                        }}
                        size='sm'
                        type='button'
                        variant='outline'
                      >
                        {completed ? <RotateCcw /> : <Play />}
                        {completed ? t('setup.retry') : latest ? t('setup.continue') : t('setup.start')}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <HistoryCard
          action={
            topicSessions.length > 0 ? (
              <Button asChild size='sm' variant='ghost'>
                <Link to='/progress'>{tCommon('showAll')}</Link>
              </Button>
            ) : undefined
          }
          description={t('history.description')}
          empty={t('history.empty')}
          icon={Brain}
          isEmpty={topicSessions.length === 0}
          title={t('history.title')}
        >
          {topicSessions.slice(0, 5).map((session) => {
            const status = fromSessionStatus(session.status);

            return (
              <HistoryRow
                badge={status === 'completed' ? undefined : <ActivityStatusBadge status={status} />}
                key={session.id}
                meta={
                  <>
                    {formatDate(session.completedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
                    {' · '}
                    {status === 'completed'
                      ? t('history.tasks', { count: session.taskCount })
                      : t('history.progress', { done: session.results.length, total: session.taskCount })}
                  </>
                }
                onSelect={() => {
                  if (status === 'completed') {
                    void navigate({ params: { sessionId: session.id }, to: '/progress/theory/$sessionId' });
                    return;
                  }

                  continueSession(session);
                }}
                title={session.sectionTitle}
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
    </div>
  );
}
