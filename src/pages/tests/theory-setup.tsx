import { ScoreRing } from '@local/components/score-ring';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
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
import { Textarea } from '@local/components/ui/textarea';
import { useOnlineStatus } from '@local/core/hooks/use-online-status';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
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
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  LoaderCircle,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

type Phase = 'setup' | 'playing' | 'result';

function errorCode(error: unknown) {
  return asAiErrorCode(error instanceof AiServiceError ? error.code : 'unknown');
}

function taskLabel(type: TheoryTask['type']) {
  if (type === 'cloze') return 'cloze';
  if (type === 'transform') return 'transform';
  if (type === 'rule') return 'rule';
  return 'explain';
}

export function TheorySetup({ onRunningChange }: { onRunningChange?: (running: boolean) => void }) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theoryDrill' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tAiErrors } = useTranslation('translation', { keyPrefix: 'ai.errors' });
  const { settings: settingsCollection, theoryDrills, theorySessions } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings: settingsCollection }));
  const { data: drillRows } = useLiveQuery((q) => q.from({ theoryDrill: theoryDrills }));
  const { data: sessionRows } = useLiveQuery((q) => q.from({ theorySession: theorySessions }));
  const search = useSearch({ strict: false }) as { topic?: string };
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

  const [phase, setPhase] = useState<Phase>('setup');
  const [queue, setQueue] = useState<TheorySection[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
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
  const [completed, setCompleted] = useState<TheorySession | null>(null);
  const [showTheory, setShowTheory] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (searchTopicId) setSelectedTopicId(searchTopicId);
  }, [searchTopicId]);

  // Keep the chosen topic in the URL so switching the test type keeps it.
  useEffect(() => {
    if (searchTopicId || !selectedTopicId) return;

    void navigate({
      to: '/tests',
      search: { type: 'theory', topic: selectedTopicId },
      replace: true,
      resetScroll: false,
    });
  }, [navigate, searchTopicId, selectedTopicId]);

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

  const canStart = Boolean(topic) && providerReady && online && !busy;

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    void navigate({
      to: '/tests',
      search: { type: 'theory', topic: topicId },
      replace: true,
      resetScroll: false,
    });
  };

  const sectionForSession = (session: TheorySession): TheorySection =>
    sections.find((section) => section.id === session.sectionId) ?? {
      hash: '',
      id: session.sectionId,
      order: 0,
      text: '',
      title: session.sectionTitle,
    };

  const createCreatedSession = async (
    section: TheorySection,
    tasks: TheoryTask[],
    providerLabel: string,
    model: string,
    startedAtValue: string,
  ) => {
    if (!topic) return null;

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
      const transaction = theorySessions.insert(session);
      await transaction.when('settled');
      return session.id;
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
      return null;
    }
  };

  const openSection = async (
    section: TheorySection,
    replay?: { tasks: TheoryTask[]; providerLabel: string; model: string; session?: TheorySession },
  ) => {
    if (!topic || !appSettings) return;

    setActiveSection(section);
    setActiveTasks(replay?.tasks ?? []);
    setActiveProvider(replay ? { model: replay.model, providerLabel: replay.providerLabel } : null);
    setTaskIndex(0);
    setResults([]);
    setActiveSessionId(null);
    setCurrentResult(null);
    setSelectedOption(null);
    setRuleAnswers({});
    setAnswerText('');
    setStartedAt(null);
    setError(null);
    setCompleted(null);
    setShowTheory(false);
    setPhase('playing');

    if (replay) {
      if (replay.session) {
        setResults(replay.session.results);
        setTaskIndex(Math.min(replay.session.results.length, Math.max(0, replay.session.tasks.length - 1)));
        setActiveSessionId(replay.session.id);
      }
      setStartedAt(new Date().toISOString());
      return;
    }

    const id = theoryDrillId({ feedbackLanguage, language, sectionId: section.id, topicId: topic.id });
    const cached = drillRows?.find((drill) => drill.id === id);

    const startTasks = async (tasks: TheoryTask[], providerLabel: string, model: string) => {
      const startedAtValue = new Date().toISOString();
      setActiveTasks(tasks);
      setActiveProvider({ model, providerLabel });
      setStartedAt(startedAtValue);
      const sessionId = await createCreatedSession(section, tasks, providerLabel, model, startedAtValue);
      setActiveSessionId(sessionId);
    };

    if (cached && cached.sectionHash === section.hash && cached.promptVersion === THEORY_DRILL_PROMPT_VERSION) {
      await startTasks(cached.tasks, cached.providerLabel, cached.model);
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

      await startTasks(generated.tasks, generated.providerLabel, generated.model);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      setError({ code: errorCode(reason), detail: reason instanceof Error ? reason.message : String(reason) });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const continueSession = (session: TheorySession) => {
    const section = sectionForSession(session);

    setActiveSection(section);
    setActiveTasks(session.tasks);
    setActiveProvider({ model: session.model, providerLabel: session.providerLabel });
    setResults(session.results);
    setTaskIndex(Math.min(session.results.length, Math.max(0, session.tasks.length - 1)));
    setActiveSessionId(session.id);
    setStartedAt(new Date().toISOString());
    setCurrentResult(null);
    setSelectedOption(null);
    setRuleAnswers({});
    setAnswerText('');
    setError(null);
    setCompleted(null);
    setShowTheory(false);
    setPhase('playing');
  };

  const openOrContinue = (section: TheorySection) => {
    const latest = topicSessions.find((session) => session.sectionId === section.id);

    if (latest && latest.status !== 'completed') {
      continueSession(latest);
      return;
    }

    void openSection(section);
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
        const transaction = theorySessions.update(session.id, (draft) => {
          Object.assign(draft, session);
        });
        await transaction.when('settled');
      } else {
        const transaction = theorySessions.insert(session);
        await transaction.when('settled');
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

  const startSingle = (section: TheorySection) => {
    setQueue([section]);
    setQueueIndex(0);
    openOrContinue(section);
  };

  const startAll = () => {
    if (sections.length === 0) return;
    setQueue(sections);
    setQueueIndex(0);
    openOrContinue(sections[0]);
  };

  const exitRun = async () => {
    abortRef.current?.abort();

    const finalResults = currentResult ? [...results, currentResult] : results;
    if (finalResults.length > 0) {
      const saved = await persistProgress(finalResults);
      if (saved) toast.success(t('session.saved'));
    }

    setPhase('setup');
    setQueue([]);
    setQueueIndex(0);
    setActiveSection(null);
    setActiveTasks([]);
    setActiveSessionId(null);
    setResults([]);
    setCurrentResult(null);
    setCompleted(null);
    setError(null);
  };

  const backToSetup = () => {
    setPhase('setup');
    setQueue([]);
    setQueueIndex(0);
    setCompleted(null);
    setActiveTasks([]);
    setActiveSessionId(null);
    setResults([]);
    setCurrentResult(null);
    setError(null);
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

  const finishSession = async (finalResults: TheoryTaskResult[]) => {
    const session = await persistProgress(finalResults);
    if (!session) return;

    setActiveSessionId(null);
    setCompleted(session);
    setPhase('result');
  };

  const goNextTask = () => {
    if (!currentResult) return;

    const nextResults = [...results, currentResult];
    setResults(nextResults);

    if (taskIndex + 1 < activeTasks.length) {
      setTaskIndex(taskIndex + 1);
      setCurrentResult(null);
      setSelectedOption(null);
      setRuleAnswers({});
      setAnswerText('');
      return;
    }

    void finishSession(nextResults);
  };

  const replayCompleted = () => {
    if (!completed) return;

    const section = sectionForSession(completed);

    setQueue([section]);
    setQueueIndex(0);
    void openSection(section, {
      model: completed.model,
      providerLabel: completed.providerLabel,
      tasks: completed.tasks,
    });
  };

  const continueCompleted = () => {
    if (!completed) return;

    const section = sectionForSession(completed);
    setQueue([section]);
    setQueueIndex(0);
    continueSession(completed);
  };

  const nextSection = () => {
    const nextIndex = queueIndex + 1;
    const next = queue[nextIndex];
    if (!next) return;

    setQueueIndex(nextIndex);
    openOrContinue(next);
  };

  const openHistory = (session: TheorySession) => {
    setCompleted(session);
    setQueue([]);
    setQueueIndex(0);
    setPhase('result');
  };

  const replayHistory = (session: TheorySession) => {
    const section = sectionForSession(session);

    setQueue([section]);
    setQueueIndex(0);

    if (session.status !== 'completed') {
      continueSession(session);
      return;
    }

    void openSection(section, {
      model: session.model,
      providerLabel: session.providerLabel,
      tasks: session.tasks,
    });
  };

  const activeTask = activeTasks[taskIndex];
  const activeTaskReady = activeTask
    ? activeTask.type === 'cloze'
      ? Boolean(selectedOption)
      : activeTask.type === 'rule'
        ? activeTask.blanks.every((blank) => Boolean(ruleAnswers[blank.id]))
        : answerText.trim().length > 0
    : false;
  const hasNextSection = queue.length > 0 && queueIndex + 1 < queue.length;

  if (phase === 'playing') {
    return (
      <div className='space-y-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <Button onClick={exitRun} size='sm' variant='ghost' type='button'>
            <X />
            {t('session.exit')}
          </Button>
          <Badge variant='outline'>
            {queue.length > 1
              ? t('session.part', { current: queueIndex + 1, total: queue.length })
              : t('session.single')}
          </Badge>
        </div>

        {busy && activeTasks.length === 0 ? (
          <Card>
            <CardContent className='flex flex-col items-center gap-3 py-12 text-center'>
              <LoaderCircle className='size-6 animate-spin text-primary' />
              <p className='text-sm text-muted-foreground'>{t('session.generating')}</p>
              <Button onClick={exitRun} type='button' variant='ghost'>
                {tCommon('cancel')}
              </Button>
            </CardContent>
          </Card>
        ) : error ? (
          <Card className='border-destructive/30 bg-destructive/5'>
            <CardContent className='space-y-3'>
              <p className='font-medium'>{t('session.error')}</p>
              <p className='text-sm text-destructive'>{tAiErrors(error.code)}</p>
              {error.detail && (
                <p className='line-clamp-3 font-mono text-[11px] text-muted-foreground'>{error.detail}</p>
              )}
              <Button onClick={exitRun} type='button' variant='outline'>
                {t('session.back')}
              </Button>
            </CardContent>
          </Card>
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
              <Progress value={((taskIndex + 1) / activeTasks.length) * 100} />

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

  if (phase === 'result' && completed) {
    const isComplete = completed.status === 'completed';
    const completedProgress = Math.round((completed.results.length / Math.max(1, completed.taskCount)) * 100);

    return (
      <div className='space-y-4'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <Brain className='size-4 text-primary' />
              {isComplete
                ? t('result.title')
                : completed.status === 'created'
                  ? t('result.createdTitle')
                  : t('result.unfinishedTitle')}
            </CardTitle>
            <CardDescription>{completed.sectionTitle}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-5'>
            <div className='flex flex-col items-center gap-4 sm:flex-row'>
              <ScoreRing
                label={isComplete ? t('result.score') : t('result.progress')}
                size={132}
                strokeWidth={10}
                value={isComplete ? completed.score : completedProgress}
              />
              <div className='space-y-1 text-center sm:text-left'>
                <p className='text-sm font-medium'>
                  {isComplete
                    ? t('result.correct', { correct: completed.correctCount, total: completed.taskCount })
                    : t('result.progressCount', {
                        done: completed.results.length,
                        total: completed.taskCount,
                      })}
                </p>
                <p className='text-xs text-muted-foreground'>
                  {formatDate(completed.completedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
                <p className='text-xs text-muted-foreground'>
                  {completed.providerLabel} · {completed.model}
                </p>
              </div>
            </div>

            <div className='space-y-2'>
              {completed.tasks.map((task, index) => {
                const result = completed.results.find((item) => item.taskId === task.id);
                return (
                  <div className='rounded-xl border p-3' key={task.id}>
                    <div className='flex items-center justify-between gap-2'>
                      <p className='text-sm font-medium'>
                        {index + 1}. {t(`result.${taskLabel(task.type)}`)}
                      </p>
                      <Badge
                        variant={
                          result
                            ? result.correct
                              ? 'success'
                              : result.score > 0
                                ? 'warning'
                                : 'destructive'
                            : 'outline'
                        }
                      >
                        {result ? `${result.score}%` : tCommon('noData')}
                      </Badge>
                    </div>
                    <p className='mt-1 line-clamp-2 text-sm text-muted-foreground'>
                      {task.type === 'cloze'
                        ? task.sentence.replace('{{blank}}', '___')
                        : task.type === 'transform'
                          ? task.source
                          : task.type === 'rule'
                            ? task.instruction
                            : task.prompt}
                    </p>
                    {result?.type === 'explain' && result.missingPoints.length > 0 && (
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {t('session.missing')}: {result.missingPoints.join(' · ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className='flex flex-col gap-2 sm:flex-row sm:justify-end'>
              <Button onClick={backToSetup} type='button' variant='outline'>
                {t('result.setup')}
              </Button>
              {isComplete ? (
                <>
                  <Button onClick={replayCompleted} type='button' variant='outline'>
                    <RotateCcw />
                    {t('result.again')}
                  </Button>
                  {hasNextSection && (
                    <Button onClick={nextSection} type='button'>
                      {t('result.next')}
                      <ArrowRight />
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button onClick={replayCompleted} type='button' variant='outline'>
                    <RotateCcw />
                    {t('result.restart')}
                  </Button>
                  <Button onClick={continueCompleted} type='button'>
                    {t('result.continue')}
                    <ArrowRight />
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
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
        <CardContent className='space-y-4'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <p className='text-xs font-medium tracking-wide text-muted-foreground uppercase'>{t('setup.sections')}</p>
            <Button disabled={!canStart || sections.length === 0} onClick={startAll} size='sm' type='button'>
              <Play />
              {t('setup.all')}
            </Button>
          </div>

          {sections.length === 0 ? (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
              {t('setup.empty')}
            </p>
          ) : (
            <div className='divide-y'>
              {sections.map((section, index) => {
                const latest = latestBySection.get(section.id);
                const notCompleted = Boolean(latest && latest.status !== 'completed');

                return (
                  <div
                    className='flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between'
                    key={section.id}
                  >
                    <div className='min-w-0'>
                      <p className='text-sm font-medium'>
                        <span className='mr-2 text-muted-foreground tabular-nums'>{index + 1}.</span>
                        {section.title}
                      </p>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {!latest
                          ? t('setup.notStarted')
                          : latest.status === 'created'
                            ? t('setup.created')
                            : latest.status === 'incomplete'
                              ? t('setup.incomplete', {
                                  done: latest.results.length,
                                  total: latest.taskCount,
                                })
                              : t('setup.lastScore', { score: latest.score })}
                      </p>
                    </div>
                    <Button
                      disabled={!canStart}
                      onClick={() => startSingle(section)}
                      size='sm'
                      type='button'
                      variant='outline'
                    >
                      {notCompleted || !latest ? <Play /> : <RotateCcw />}
                      {notCompleted ? t('setup.continue') : latest ? t('setup.retry') : t('setup.start')}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('history.title')}</CardTitle>
          <CardDescription>{t('history.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {topicSessions.length === 0 ? (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
              {t('history.empty')}
            </p>
          ) : (
            <div className='divide-y'>
              {topicSessions.slice(0, 8).map((session) => {
                const notCompleted = session.status !== 'completed';

                return (
                  <div className='flex items-center justify-between gap-3 py-3' key={session.id}>
                    <button className='min-w-0 text-left' onClick={() => openHistory(session)} type='button'>
                      <div className='flex items-center gap-2'>
                        <p className='truncate text-sm font-medium'>{session.sectionTitle}</p>
                        {notCompleted && (
                          <Badge variant='warning'>
                            {session.status === 'created' ? t('history.created') : t('history.incomplete')}
                          </Badge>
                        )}
                      </div>
                      <p className='mt-0.5 text-xs text-muted-foreground'>
                        {formatDate(session.completedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
                        {' · '}
                        {notCompleted
                          ? t('history.progress', {
                              done: session.results.length,
                              total: session.taskCount,
                            })
                          : `${session.score}%`}
                      </p>
                    </button>
                    <Button onClick={() => replayHistory(session)} size='sm' type='button' variant='ghost'>
                      {notCompleted ? <Play /> : <RotateCcw />}
                      {notCompleted ? t('history.continue') : t('history.replay')}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
