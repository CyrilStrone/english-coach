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
import { Progress } from '@local/components/ui/progress';
import { Textarea } from '@local/components/ui/textarea';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { evaluateWriting } from '@local/features/ai/ai.service';
import {
  calculateAttemptScore,
  calculateMastery,
  calculateNextReviewAt,
  calculateReviewDays,
  getLatestTopicAttempt,
} from '@local/features/scoring/scoring';
import { toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { getFilledBlankCount, getTestBlankCount, gradeCloze } from '@local/features/tests/cloze';
import { ClozeExerciseCard } from '@local/features/tests/cloze-exercise';
import type { Attempt, TestAnswers } from '@local/features/tests/test.schema';
import { getTopic } from '@local/features/topics/topics.registry';
import { countWords, formatDate, formatDuration, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, LoaderCircle, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

function emptyAnswers(): TestAnswers {
  return { writing: {}, cloze: {}, updatedAt: new Date().toISOString() };
}

function errorCode(error: unknown) {
  return asAiErrorCode(error instanceof AiServiceError ? error.code : 'unknown');
}

export function PageTestRunner() {
  const { testId } = useParams({ strict: false }) as { testId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'test' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tResult } = useTranslation('translation', { keyPrefix: 'result' });
  const { settings, tests, attempts } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const { data: testRows } = useLiveQuery((q) => q.from({ test: tests }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const navigate = useNavigate();

  const appSettings = settingsRows?.find((row) => row.id === 'app') ?? null;
  const test = useMemo(() => (testRows ?? []).find((row) => row.id === testId) ?? null, [testId, testRows]);
  const testEntityId = test?.id;
  const testStatus = test?.status;
  const topic = test ? getTopic(test.topicId) : undefined;
  const [answers, setAnswers] = useState<TestAnswers>(emptyAnswers);
  const [hydrated, setHydrated] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<{ code: AiErrorCode; detail?: string } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const hydratedTestId = useRef<string | null>(null);

  useEffect(() => {
    if (!test || hydratedTestId.current === test.id) return;
    hydratedTestId.current = test.id;
    setAnswers(test.draft ?? emptyAnswers());
    setHydrated(true);
  }, [test]);

  useEffect(() => {
    if (!testEntityId || testStatus !== 'ready') return;
    const now = new Date().toISOString();
    void tests
      .update(testEntityId, (draft) => {
        draft.status = 'in_progress';
        draft.startedAt = now;
        draft.updatedAt = now;
      })
      .when('settled');
  }, [testEntityId, testStatus, tests]);

  useEffect(() => {
    if (!hydrated || !testEntityId || testStatus === 'completed') return;

    const timer = window.setTimeout(() => {
      const now = new Date().toISOString();
      void tests
        .update(testEntityId, (draft) => {
          draft.draft = { ...answers, updatedAt: now };
          draft.updatedAt = now;
          if (draft.status === 'ready') {
            draft.status = 'in_progress';
            draft.startedAt = now;
          }
        })
        .when('settled');
    }, 700);

    return () => window.clearTimeout(timer);
  }, [answers, hydrated, testEntityId, testStatus, tests]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  if (!test) {
    return (
      <Card className='mx-auto max-w-lg text-center'>
        <CardHeader>
          <CardTitle>{t('notFound')}</CardTitle>
          <CardDescription>{t('notFoundText')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/tests'>{t('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const writingFilled = test.writingTasks.filter((task) => (answers.writing[task.id] ?? '').trim().length > 0).length;
  const clozeFilled = getFilledBlankCount(test, answers.cloze);
  const clozeTotal = getTestBlankCount(test);
  const total = test.writingTasks.length + clozeTotal;
  const filled = writingFilled + clozeFilled;
  const progress = total === 0 ? 0 : Math.round((filled / total) * 100);
  const hasWriting = test.writingTasks.length > 0;
  const hasCloze = test.clozeExercises.length > 0;

  const completedAttempt = test.attemptId ? (attemptRows ?? []).find((attempt) => attempt.id === test.attemptId) : null;

  const updateWriting = (taskId: string, value: string) => {
    setAnswers((current) => ({
      ...current,
      writing: { ...current.writing, [taskId]: value },
      updatedAt: new Date().toISOString(),
    }));
  };

  const updateCloze = (blankId: string, value: string | null) => {
    setAnswers((current) => {
      const nextCloze = { ...current.cloze };
      if (value) nextCloze[blankId] = value;
      else delete nextCloze[blankId];
      return { ...current, cloze: nextCloze, updatedAt: new Date().toISOString() };
    });
  };

  const resetExercise = (exerciseId: string) => {
    const exercise = test.clozeExercises.find((item) => item.id === exerciseId);
    if (!exercise) return;
    setAnswers((current) => {
      const nextCloze = { ...current.cloze };
      for (const blank of exercise.blanks) delete nextCloze[blank.id];
      return { ...current, cloze: nextCloze, updatedAt: new Date().toISOString() };
    });
  };

  const submit = async () => {
    setError(null);
    if (hasWriting && !appSettings) {
      setError({ code: 'missing_config' });
      return;
    }

    try {
      setEvaluating(true);
      const controller = new AbortController();
      abortRef.current = controller;
      const apiKey = readApiKey();
      const clozeResult = gradeCloze(test, answers.cloze);
      let evaluation: Awaited<ReturnType<typeof evaluateWriting>> | null = null;

      if (hasWriting && appSettings) {
        evaluation = await evaluateWriting({
          topic: topic ?? {
            id: test.topicId,
            version: test.topicVersion,
            level: test.level,
            title: { 'ru-RU': test.title, 'en-US': test.title },
            description: { 'ru-RU': '', 'en-US': '' },
            rules: [],
            generation: {
              writing: { tasks: test.writingTasks.length, minWordsPerTask: 25 },
              cloze: { exercises: test.clozeExercises.length, blanksPerExercise: 2, distractorsPerExercise: 2 },
            },
            answerBank: [],
            promptNotes: [],
          },
          test,
          writingAnswers: answers.writing,
          feedbackLanguage: appSettings.feedbackLanguage,
          config: toProviderConfig(appSettings),
          apiKey,
          signal: controller.signal,
        });
      }

      const writingScore = evaluation
        ? Math.round(
            evaluation.taskResults.reduce((sum, task) => sum + task.score, 0) /
              Math.max(1, evaluation.taskResults.length),
          )
        : 0;
      const totalScore = calculateAttemptScore(writingScore, clozeResult.score, {
        writing: hasWriting ? 0.6 : 0,
        cloze: hasCloze ? 0.4 : 0,
      });

      const topicAttempts = (attemptRows ?? []).filter((attempt) => attempt.topicId === test.topicId);
      const previousAttempt = getLatestTopicAttempt(topicAttempts, test.topicId);
      const masteryBefore = previousAttempt?.masteryAfter ?? null;
      const masteryAfter = calculateMastery(masteryBefore, totalScore, topicAttempts.length);
      const reviewDays = calculateReviewDays({
        mastery: masteryAfter,
        aiSuggestion: evaluation?.reviewInDays ?? null,
        recentScores: [...topicAttempts.map((attempt) => attempt.totalScore), totalScore],
      });
      const now = new Date();
      const startedAt = test.startedAt ?? now.toISOString();
      const attempt: Attempt = {
        id: crypto.randomUUID(),
        testId: test.id,
        topicId: test.topicId,
        level: test.level,
        startedAt,
        completedAt: now.toISOString(),
        durationSec: Math.max(0, Math.round((now.getTime() - new Date(startedAt).getTime()) / 1000)),
        answers: {
          writing: answers.writing,
          cloze: answers.cloze,
        },
        clozeResult,
        writingResult: {
          score: writingScore,
          tasks: evaluation
            ? test.writingTasks.map((task) => {
                const result = evaluation?.taskResults.find((item) => item.taskId === task.id);
                return (
                  result ?? {
                    taskId: task.id,
                    score: 0,
                    targetUse: 0,
                    grammar: 0,
                    meaning: 0,
                    corrected: '',
                    feedback: '',
                  }
                );
              })
            : [],
        },
        totalScore,
        masteryBefore,
        masteryAfter,
        reviewDays,
        nextReviewAt: calculateNextReviewAt(now, reviewDays),
        evaluation: {
          summary: evaluation?.summary ?? t('submit.clozeOnlySummary'),
          strengths: evaluation?.strengths ?? [],
          improvements: evaluation?.improvements ?? [],
          language: appSettings?.feedbackLanguage ?? 'ru-RU',
        },
        providerLabel: test.providerLabel,
        model: test.model,
      };

      const insert = attempts.insert(attempt);
      await insert.when('settled');
      await tests
        .update(test.id, (draft) => {
          draft.status = 'completed';
          draft.attemptId = attempt.id;
          draft.draft = null;
          draft.updatedAt = new Date().toISOString();
        })
        .when('settled');

      toast.success(t('submit.action'));
      await navigate({ to: '/progress/attempts/$attemptId', params: { attemptId: attempt.id } });
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      const code = errorCode(reason);
      setError({ code, detail: reason instanceof Error ? reason.message : String(reason) });
    } finally {
      setEvaluating(false);
      abortRef.current = null;
    }
  };

  const requestSubmit = () => {
    if (writingFilled < test.writingTasks.length || clozeFilled < clozeTotal) {
      setConfirmOpen(true);
      return;
    }
    void submit();
  };

  const handleRetake = async () => {
    if (!testEntityId) return;

    try {
      setRetaking(true);
      const now = new Date().toISOString();
      const transaction = tests.update(testEntityId, (draft) => {
        draft.status = 'ready';
        draft.startedAt = null;
        draft.attemptId = null;
        draft.draft = null;
        draft.updatedAt = now;
      });
      await transaction.when('settled');

      hydratedTestId.current = null;
      setHydrated(false);
      setAnswers(emptyAnswers());
      setConfirmOpen(false);
      setError(null);
    } catch (reason) {
      toast.error(tCommon('error'), {
        description: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setRetaking(false);
    }
  };

  if (test.status === 'completed' && test.attemptId) {
    return (
      <div className='mx-auto max-w-2xl space-y-6'>
        <PageHeader
          actions={<Badge variant='outline'>{test.level}</Badge>}
          description={test.title}
          eyebrow={topic ? localizedText(topic.title, i18n.language) : undefined}
          title={tResult('title')}
        />
        <Card>
          <CardContent className='space-y-5'>
            <div className='flex flex-wrap items-center gap-4'>
              <span className='flex size-12 shrink-0 items-center justify-center rounded-full bg-success/10'>
                <CheckCircle2 className='size-6 text-success' />
              </span>
              <div className='min-w-0'>
                <p className='truncate text-lg font-semibold'>{test.title}</p>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {completedAttempt
                    ? `${tResult('attemptedAt', {
                        date: formatDate(completedAttempt.completedAt, i18n.language, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }),
                      })} · ${tResult('duration', { duration: formatDuration(completedAttempt.durationSec, i18n.language) })}`
                    : test.title}
                </p>
              </div>
              {completedAttempt && (
                <p className='ml-auto text-4xl font-semibold tabular-nums'>{completedAttempt.totalScore}</p>
              )}
            </div>

            {completedAttempt && (
              <div className='grid gap-3 sm:grid-cols-3'>
                <div className='rounded-xl border bg-muted/30 p-3'>
                  <p className='text-[11px] text-muted-foreground'>{tResult('writing')}</p>
                  <p className='text-lg font-semibold tabular-nums'>{completedAttempt.writingResult.score}</p>
                </div>
                <div className='rounded-xl border bg-muted/30 p-3'>
                  <p className='text-[11px] text-muted-foreground'>{tResult('cloze')}</p>
                  <p className='text-lg font-semibold tabular-nums'>{completedAttempt.clozeResult.score}</p>
                </div>
                <div className='rounded-xl border bg-muted/30 p-3'>
                  <p className='text-[11px] text-muted-foreground'>{tResult('mastery')}</p>
                  <p className='text-lg font-semibold tabular-nums'>
                    {completedAttempt.masteryBefore ?? '—'} → {completedAttempt.masteryAfter}
                  </p>
                </div>
              </div>
            )}

            <div className='flex flex-wrap gap-2'>
              <Button disabled={retaking} onClick={() => void handleRetake()} type='button'>
                {retaking ? <LoaderCircle className='animate-spin' /> : <RotateCcw />}
                {tResult('retake')}
              </Button>
              <Button asChild>
                <Link params={{ attemptId: test.attemptId }} to='/progress/attempts/$attemptId'>
                  {tResult('toProgress')}
                </Link>
              </Button>
              <Button asChild variant='ghost'>
                <Link to='/tests'>{t('back')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className='space-y-8'>
      <div>
        <Button asChild className='-ml-2 mb-4' size='sm' variant='ghost'>
          <Link to='/tests'>
            <ArrowLeft />
            {t('back')}
          </Link>
        </Button>
        <PageHeader
          actions={<Badge variant='outline'>{test.level}</Badge>}
          description={test.title}
          title={topic ? localizedText(topic.title, i18n.language) : test.title}
        />
      </div>

      <div className='full-bleed-content sticky top-16 z-10 border-y bg-background/90 py-3 backdrop-blur lg:top-0'>
        <div className='mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8'>
          <div className='flex items-center justify-between gap-4 text-xs'>
            <span className='font-medium'>{t('progress', { filled, total })}</span>
            <span className='text-muted-foreground'>{progress}%</span>
          </div>
          <Progress className='mt-2 h-1.5' value={progress} />
        </div>
      </div>

      {hasWriting && (
        <section className='space-y-4'>
          <div>
            <h2 className='text-xl font-semibold'>{t('writing.title')}</h2>
            <p className='mt-1 text-sm text-muted-foreground'>{t('writing.hint')}</p>
          </div>

          <div className='space-y-4'>
            {test.writingTasks.map((task, index) => {
              const value = answers.writing[task.id] ?? '';
              const words = countWords(value);
              const tooShort = words > 0 && words < task.minWords;

              return (
                <Card key={task.id}>
                  <CardHeader>
                    <div className='flex flex-wrap items-center gap-2'>
                      <Badge variant='outline'>{t('writing.task', { number: index + 1 })}</Badge>
                      <Badge variant={tooShort ? 'warning' : words > 0 ? 'success' : 'secondary'}>
                        {t('writing.wordCount', { count: words })}
                      </Badge>
                      <span className='text-xs text-muted-foreground'>
                        {t('writing.minWords', { count: task.minWords })}
                      </span>
                    </div>
                    <CardTitle className='mt-2 text-base leading-6'>{task.situation}</CardTitle>
                    <CardDescription>{task.instruction}</CardDescription>
                  </CardHeader>
                  <CardContent className='space-y-2'>
                    <p className='text-xs text-primary'>
                      {t('writing.require', { structures: task.requiredStructures.join(', ') })}
                    </p>
                    <Textarea
                      aria-label={t('writing.task', { number: index + 1 })}
                      className='font-serif text-base leading-7'
                      onChange={(event) => updateWriting(task.id, event.target.value)}
                      placeholder={t('writing.placeholder')}
                      value={value}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {hasCloze && (
        <section className='space-y-4'>
          <div>
            <h2 className='text-xl font-semibold'>{t('cloze.title')}</h2>
            <p className='mt-1 text-sm text-muted-foreground'>{t('cloze.hint')}</p>
          </div>

          <div className='space-y-4'>
            {test.clozeExercises.map((exercise, index) => (
              <ClozeExerciseCard
                answers={answers.cloze}
                exercise={exercise}
                index={index}
                key={exercise.id}
                onChange={updateCloze}
                onReset={() => resetExercise(exercise.id)}
              />
            ))}
          </div>
        </section>
      )}

      <Card className='bg-card/95 shadow-lg backdrop-blur'>
        <CardContent className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='min-w-0'>
            <p className='text-sm font-medium'>{t('progress', { filled, total })}</p>
            <p className='mt-0.5 text-xs text-muted-foreground'>{t('submit.hint')}</p>
          </div>
          <Button className='shrink-0 sm:min-w-44' disabled={evaluating} onClick={requestSubmit} size='lg'>
            {evaluating ? <LoaderCircle className='animate-spin' /> : <Sparkles />}
            {evaluating ? t('submit.submitting') : t('submit.action')}
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('submit.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {hasWriting && hasCloze
                ? t('submit.incompleteText', {
                    writing: test.writingTasks.length - writingFilled,
                    cloze: clozeTotal - clozeFilled,
                  })
                : hasWriting
                  ? t('submit.incompleteTextWritingOnly', { writing: test.writingTasks.length - writingFilled })
                  : t('submit.incompleteTextClozeOnly', { cloze: clozeTotal - clozeFilled })}
              <br />
              {t('submit.confirmText')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                void submit();
              }}
            >
              {t('submit.confirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {evaluating && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm'>
          <Card className='w-full max-w-md text-center shadow-2xl'>
            <CardContent className='flex flex-col items-center gap-4'>
              <div className='flex size-14 items-center justify-center rounded-full bg-accent'>
                <LoaderCircle className='size-7 animate-spin text-primary' />
              </div>
              <div>
                <p className='font-semibold'>{hasWriting ? t('submit.evaluating') : t('submit.checkingCloze')}</p>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {hasWriting ? t('submit.evaluatingHint') : t('submit.checkingClozeHint')}
                </p>
              </div>
              <Button onClick={() => abortRef.current?.abort()} variant='ghost'>
                {tCommon('cancel')}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {error && !evaluating && (
        <div className='fixed inset-x-4 bottom-24 z-40 mx-auto max-w-xl rounded-xl border border-destructive/30 bg-card p-4 shadow-xl lg:bottom-8'>
          <AiErrorNotice
            actions={
              <>
                <Button onClick={() => void submit()} size='sm' variant='outline'>
                  {t('submit.retry')}
                </Button>
                <Button onClick={() => setError(null)} size='sm' variant='ghost'>
                  {tCommon('close')}
                </Button>
              </>
            }
            className='border-0 bg-transparent p-0'
            code={error.code}
            detail={error.detail}
            title={t('submit.failed')}
          />
        </div>
      )}
    </div>
  );
}
