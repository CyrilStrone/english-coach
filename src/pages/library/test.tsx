import { AiErrorNotice } from '@local/components/ai-error-notice';
import { PageHeader } from '@local/components/page-header';
import { RunProgress } from '@local/components/run-progress';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { CodeBlock } from '@local/components/ui/code-block';
import { useRunActivity } from '@local/contexts/context-run-activity';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { evaluateOpenTask } from '@local/features/packs/pack-ai';
import { taskScore } from '@local/features/packs/packs.grading';
import type { PackAttempt, TaskAnswer, TestTask } from '@local/features/packs/packs.schema';
import { packTheory } from '@local/features/packs/packs.selectors';
import { ReviewRatingPanel } from '@local/features/packs/review-rating';
import { TaskSentence, TaskView } from '@local/features/packs/task-views';
import type { AnswerValue } from '@local/features/packs/task-views/types';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { cn, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, BookOpen, CheckCircle2, LoaderCircle, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

interface Evaluation {
  comment: string;
  score: number;
  taskId: string;
}

function hasAnswer(task: TestTask, answer: AnswerValue | undefined) {
  if (!answer) return false;
  if (task.type === 'cloze') {
    return typeof answer === 'object' && !Array.isArray(answer) && Object.keys(answer).length >= task.blanks.length;
  }
  if (Array.isArray(answer)) return answer.length > 0;
  return typeof answer === 'string' && answer.trim().length > 0;
}

/** The bottom navigation and the tight layout hide the actions on phones and tablets, so only scroll there. */
function isCompactViewport() {
  return window.matchMedia('(max-width: 1023px)').matches;
}

/** Top inset the run bar sticks to, read from its CSS instead of assuming a header size. */
function stickyInset(bar: HTMLElement) {
  const sticky = bar.firstElementChild as HTMLElement | null;
  return sticky ? Number.parseFloat(getComputedStyle(sticky).top) || 0 : 0;
}

/** Scrolls by the measured distance to the sticky run bar. */
function scrollToRunBar(bar: HTMLElement | null) {
  if (!bar) return;

  const delta = bar.getBoundingClientRect().top - stickyInset(bar);
  if (Math.abs(delta) < 1) return;

  window.scrollBy({ behavior: 'instant', top: Math.round(delta) });
}

export function PagePackTest() {
  const { entryId, testSetId } = useParams({ strict: false }) as { entryId?: string; testSetId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'packTest' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tCards } = useTranslation('translation', { keyPrefix: 'cards.game' });
  const { activePack: pack } = useSubject();
  const { packAttempts, packTestSets, settings } = useStorage();
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const testSet = (testSetRows ?? []).find(
    (row) => row.packId === pack?.id && row.entryId === entryId && row.data.id === testSetId,
  );
  const appSettings = settingsRows?.find((row) => row.id === 'app');
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [grading, setGrading] = useState(false);
  const [gradingError, setGradingError] = useState<AiErrorCode | null>(null);
  const [step, setStep] = useState(0);
  const [checked, setChecked] = useState(false);
  const [completedAttempt, setCompletedAttempt] = useState<PackAttempt | null>(null);
  const [runInset, setRunInset] = useState(0);
  const startedAt = useRef(new Date().toISOString());
  const resultRef = useRef<HTMLDivElement | null>(null);
  const actionRef = useRef<HTMLDivElement | null>(null);
  const runBarRef = useRef<HTMLDivElement | null>(null);
  useRunActivity(!submitted);
  const sequential = testSet ? testSet.data.mode !== 'test' : false;

  useEffect(() => {
    if (!testSet?.key) return;
    let cancelled = false;

    const align = () => {
      if (!cancelled) scrollToRunBar(runBarRef.current);
    };

    // Wait for the first layout and for webfonts, then align by the measured distance.
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(align));
    void document.fonts.ready.then(align);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [testSet?.key]);

  useEffect(() => {
    if (!testSet?.key) return;

    const measure = () => {
      const bar = runBarRef.current;
      setRunInset(bar ? stickyInset(bar) : 0);
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [testSet?.key]);

  useEffect(() => {
    if (!submitted || !isCompactViewport()) return;
    // Only move if the result is actually out of view.
    resultRef.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  }, [submitted]);

  useEffect(() => {
    if (!checked || submitted || !isCompactViewport()) return;
    // The verdict block grows the card and can push the next action below the fold.
    actionRef.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  }, [checked, submitted]);

  const theory = pack && testSet ? packTheory(pack, testSet.entryId) : '';

  const result = useMemo(() => {
    if (!testSet) return null;

    const details = testSet.data.tasks.map((task) => {
      const evaluation = evaluations.find((item) => item.taskId === task.id);
      const score = taskScore(task, answers[task.id] ?? '', evaluation);
      return { evaluation, score, task };
    });

    return {
      correct: details.filter((item) => item.score >= 60).length,
      details,
      score: Math.round(details.reduce((sum, item) => sum + item.score, 0) / details.length),
      total: details.length,
    };
  }, [answers, evaluations, testSet]);

  if (!pack || !testSet) {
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

  const answered = testSet.data.tasks.filter((task) => {
    const answer = answers[task.id];
    if (task.type === 'cloze')
      return answer && typeof answer === 'object' && Object.keys(answer).length >= task.blanks.length;
    if (Array.isArray(answer)) return answer.length > 0;
    return typeof answer === 'string' && answer.trim().length > 0;
  }).length;
  const progress = Math.round((answered / testSet.data.tasks.length) * 100);
  const currentTask = testSet.data.tasks[step];
  const currentAnswered = hasAnswer(currentTask, answers[currentTask.id]);
  const lastStep = step === testSet.data.tasks.length - 1;
  const large = testSet.data.mode !== 'test';
  const progressLabel = sequential
    ? testSet.data.mode === 'cards'
      ? tCards('progress', { current: step + 1, total: testSet.data.tasks.length })
      : t('taskProgress', { current: step + 1, total: testSet.data.tasks.length })
    : t('answered', { done: answered, total: testSet.data.tasks.length });
  const progressValue = sequential ? Math.round(((step + 1) / testSet.data.tasks.length) * 100) : progress;

  const setAnswer = (taskId: string, value: AnswerValue) => {
    // Controls stay visible after checking or finishing; never let them change a graded answer.
    if (submitted || (sequential && checked)) return;
    setAnswers((current) => ({ ...current, [taskId]: value }));
  };

  const submit = async () => {
    if (!result) return;
    setGrading(true);
    setGradingError(null);

    try {
      const openTasks = testSet.data.tasks.filter((task) => task.type === 'open-response');
      if (openTasks.length > 0 && (!appSettings || !providerReady)) {
        throw new AiServiceError('missing_config', 'Provider is not configured');
      }

      const graded = await Promise.all(
        openTasks.map(async (task) => {
          if (task.type !== 'open-response' || !appSettings) return null;
          const answer = typeof answers[task.id] === 'string' ? (answers[task.id] as string) : '';
          const evaluation = await evaluateOpenTask({
            answer,
            apiKey,
            config: toProviderConfig(appSettings),
            explanationLanguage: pack.config.theoryLanguage,
            task,
            theory,
          });
          return { ...evaluation, taskId: task.id };
        }),
      );

      const nextEvaluations = graded.filter((item): item is Evaluation => item !== null);
      setEvaluations(nextEvaluations);

      const nextDetails = testSet.data.tasks.map((task) => ({
        score: taskScore(
          task,
          answers[task.id] ?? '',
          nextEvaluations.find((item) => item.taskId === task.id),
        ),
        task,
      }));
      const score = Math.round(nextDetails.reduce((sum, item) => sum + item.score, 0) / nextDetails.length);
      const correct = nextDetails.filter((item) => item.score >= 60).length;
      const taskAnswers: TaskAnswer[] = testSet.data.tasks.map((task) => ({
        taskId: task.id,
        type: task.type,
        value:
          answers[task.id] ??
          (task.type === 'cloze'
            ? {}
            : task.type === 'multiple-choice' || task.type === 'spot-error' || task.type === 'word-order'
              ? []
              : ''),
      }));

      const completed: PackAttempt = {
        answers: taskAnswers,
        completedAt: new Date().toISOString(),
        correct,
        evaluations: nextEvaluations,
        id: crypto.randomUUID(),
        mode: testSet.data.mode,
        packId: pack.id,
        score,
        entryId: testSet.entryId,
        startedAt: startedAt.current,
        testSetKey: testSet.key,
        testSetTitle: testSet.data.title,
        total: nextDetails.length,
      };

      await packAttempts.insert(completed).when('settled');
      setCompletedAttempt(completed);

      setSubmitted(true);
    } catch (reason) {
      setGradingError(asAiErrorCode(reason instanceof AiServiceError ? reason.code : 'unknown'));
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setGrading(false);
    }
  };

  const again = () => {
    setAnswers({});
    setEvaluations([]);
    setGradingError(null);
    setSubmitted(false);
    setCompletedAttempt(null);
    setStep(0);
    setChecked(false);
    startedAt.current = new Date().toISOString();
    scrollToRunBar(runBarRef.current);
  };

  const primaryAction = () => {
    if (submitted || !sequential) return;

    if (!checked) {
      if (currentAnswered) setChecked(true);
      return;
    }

    if (lastStep) {
      void submit();
      return;
    }

    setStep((value) => value + 1);
    setChecked(false);
    scrollToRunBar(runBarRef.current);
  };

  return (
    <div className='space-y-6 pb-16'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link params={{ entryId: testSet.entryId }} search={{ type: testSet.data.mode }} to='/catalog/$entryId'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader
        actions={
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant='secondary'>{t(`mode.${testSet.data.mode}`)}</Badge>
            {testSet.data.level && <Badge variant='outline'>{testSet.data.level}</Badge>}
            {testSet.data.sectionTitle && <Badge variant='outline'>{testSet.data.sectionTitle}</Badge>}
            <Badge variant='outline'>{t('tasksCount', { count: testSet.data.tasks.length })}</Badge>
            {testSet.data.mode === 'theory-review' && (
              <Button asChild size='sm' variant='outline'>
                <Link params={{ entryId: testSet.entryId }} to='/theory/$entryId'>
                  <BookOpen />
                  {t('openTheory')}
                </Link>
              </Button>
            )}
          </div>
        }
        description={
          testSet.data.description ? localizedText(testSet.data.description, i18n.language) : pack.description
        }
        eyebrow={pack.title}
        title={localizedText(testSet.data.title, i18n.language)}
      />

      <div ref={runBarRef}>
        <RunProgress label={progressLabel} value={progressValue} />
      </div>

      <div className='flex flex-col gap-4' style={{ minHeight: `calc(100svh - ${runInset}px)` }}>
        {gradingError && <AiErrorNotice code={gradingError} />}

        <div className='space-y-4'>
          {(sequential ? (result?.details ?? []).slice(step, step + 1) : (result?.details ?? [])).map(
            ({ evaluation, score, task }, index) => {
              const answer = answers[task.id];
              const show = submitted || (sequential && checked && task.type !== 'open-response');
              const taskIndex = sequential ? step : index;

              return (
                <Card className={cn('relative overflow-hidden', large && 'shadow-sm')} key={task.id}>
                  <div aria-hidden className='surface-grid pointer-events-none absolute inset-0 opacity-40' />
                  <CardHeader className='relative'>
                    <CardTitle className={cn('text-base leading-7', large && 'text-lg')}>
                      {large
                        ? (task.prompt ?? t('clozePrompt'))
                        : `${taskIndex + 1}. ${task.prompt ?? t('clozePrompt')}`}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='relative space-y-3'>
                    <TaskSentence large={large} task={task} />
                    <TaskView
                      answer={answer}
                      disabled={submitted || (sequential && checked)}
                      large={large}
                      onChange={(value) => setAnswer(task.id, value)}
                      onEnter={sequential ? primaryAction : undefined}
                      shortcuts={sequential}
                      showResult={show}
                      task={task}
                    />

                    {sequential && checked && task.type === 'open-response' && !submitted && (
                      <p className='rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground'>{t('aiLater')}</p>
                    )}

                    {show && (
                      <div
                        className={cn(
                          'rounded-xl border p-3 text-sm',
                          score >= 60 ? 'border-success/30 bg-success/5' : 'border-destructive/30 bg-destructive/5',
                        )}
                      >
                        <div className='flex items-center gap-2'>
                          {score >= 60 ? (
                            <CheckCircle2 className='size-4 shrink-0 text-success' />
                          ) : (
                            <XCircle className='size-4 shrink-0 text-destructive' />
                          )}
                          <p className='font-medium'>
                            {task.type === 'open-response'
                              ? t('aiScore', { value: score })
                              : score >= 60
                                ? t('correct')
                                : t('incorrect')}
                          </p>
                        </div>
                        {evaluation?.comment && <p className='mt-1 text-muted-foreground'>{evaluation.comment}</p>}
                        {task.explanation && <p className='mt-1 text-muted-foreground'>{task.explanation}</p>}
                        {score < 60 && task.type === 'short-answer' && (
                          <p className='mt-1 text-muted-foreground'>
                            {t('accepted', { answers: task.accepted.join(' / ') })}
                          </p>
                        )}
                        {score < 60 && (task.type === 'code-line' || task.type === 'code-block') && (
                          <div className='mt-2 space-y-2'>
                            <p className='text-muted-foreground'>{t('acceptedCode')}</p>
                            {task.accepted.slice(0, 1).map((snippet) => (
                              <CodeBlock code={snippet} key={snippet} language={task.language} />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            },
          )}
        </div>

        {submitted && result ? (
          <Card className='scroll-mt-24 scroll-mb-28 border-primary/30 bg-accent/20' ref={resultRef}>
            <CardContent className='space-y-3'>
              <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                  <p className='text-lg font-semibold'>{t('score', { value: result.score })}</p>
                  <p className='text-sm text-muted-foreground'>
                    {t('resultLine', { correct: result.correct, total: result.total })}
                  </p>
                </div>
                <div className='flex flex-wrap gap-2'>
                  <Button onClick={again} variant='outline'>
                    <RotateCcw />
                    {t('again')}
                  </Button>
                  <Button asChild>
                    <Link
                      params={{ entryId: testSet.entryId }}
                      search={{ type: testSet.data.mode }}
                      to='/catalog/$entryId'
                    >
                      {t('toPack')}
                    </Link>
                  </Button>
                </div>
              </div>
              {completedAttempt && (
                <ReviewRatingPanel
                  attempt={completedAttempt}
                  onUpdated={(review) => setCompletedAttempt((current) => (current ? { ...current, review } : current))}
                />
              )}
            </CardContent>
          </Card>
        ) : (
          <div className='scroll-mb-28' ref={actionRef}>
            {sequential ? (
              !checked ? (
                <Button className='w-full' disabled={!currentAnswered} onClick={() => setChecked(true)} size='lg'>
                  {t('check')}
                </Button>
              ) : lastStep ? (
                <Button className='w-full' disabled={grading} onClick={() => void submit()} size='lg'>
                  {grading ? <LoaderCircle className='animate-spin' /> : null}
                  {grading ? t('grading') : t('finish')}
                </Button>
              ) : (
                <Button
                  className='w-full'
                  onClick={() => {
                    setStep((value) => value + 1);
                    setChecked(false);
                    scrollToRunBar(runBarRef.current);
                  }}
                  size='lg'
                >
                  {t('next')}
                </Button>
              )
            ) : (
              <Button className='w-full' disabled={answered === 0 || grading} onClick={() => void submit()} size='lg'>
                {grading ? <LoaderCircle className='animate-spin' /> : null}
                {grading ? t('grading') : t('submit')}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
