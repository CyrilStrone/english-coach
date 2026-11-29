import { AiErrorNotice } from '@local/components/ai-error-notice';
import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { Progress } from '@local/components/ui/progress';
import { Textarea } from '@local/components/ui/textarea';
import { useRunActivity } from '@local/contexts/context-run-activity';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { evaluateOpenTask } from '@local/features/packs/pack-ai';
import { taskScore } from '@local/features/packs/packs.grading';
import type { TaskAnswer } from '@local/features/packs/packs.schema';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { cn, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, LoaderCircle, RotateCcw, XCircle } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

type AnswerValue = string | string[] | Record<string, string>;

interface Evaluation {
  comment: string;
  score: number;
  taskId: string;
}

export function PagePackTest() {
  const { packId, testSetId } = useParams({ strict: false }) as { packId?: string; testSetId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'packTest' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { packAttempts, packTestSets, packs, settings } = useStorage();
  const { data: packRows } = useLiveQuery((q) => q.from({ pack: packs }));
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const pack = (packRows ?? []).find((row) => row.id === packId);
  const testSet = (testSetRows ?? []).find((row) => row.packId === packId && row.data.id === testSetId);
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
  const startedAt = useRef(new Date().toISOString());
  useRunActivity(!submitted);

  const theory =
    pack && testSet
      ? (pack.theory[`${testSet.sectionId}:${i18n.language}`] ??
        pack.theory[`${testSet.sectionId}:en-US`] ??
        pack.theory[`${testSet.sectionId}:ru-RU`] ??
        '')
      : '';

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
            <Link to='/library'>{tCommon('back')}</Link>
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

  const setAnswer = (taskId: string, value: AnswerValue) => {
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
            feedbackLanguage: appSettings.feedbackLanguage,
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
          (task.type === 'cloze' ? {} : task.type === 'multiple-choice' || task.type === 'spot-error' ? [] : ''),
      }));

      await packAttempts
        .insert({
          answers: taskAnswers,
          completedAt: new Date().toISOString(),
          correct,
          evaluations: nextEvaluations,
          id: crypto.randomUUID(),
          packId: pack.id,
          score,
          sectionId: testSet.sectionId,
          startedAt: startedAt.current,
          testSetKey: testSet.key,
          testSetTitle: testSet.data.title,
          total: nextDetails.length,
        })
        .when('settled');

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
    startedAt.current = new Date().toISOString();
  };

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link params={{ packId: pack.id }} to='/library/$packId'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader
        actions={<Badge variant='outline'>{t('tasksCount', { count: testSet.data.tasks.length })}</Badge>}
        description={localizedText(testSet.data.description ?? pack.description, i18n.language)}
        eyebrow={localizedText(pack.title, i18n.language)}
        title={localizedText(testSet.data.title, i18n.language)}
      />

      <div className='space-y-1.5'>
        <div className='flex items-center justify-between text-xs text-muted-foreground'>
          <span>{t('answered', { done: answered, total: testSet.data.tasks.length })}</span>
          <span>{progress}%</span>
        </div>
        <Progress className='h-1.5' value={progress} />
      </div>

      {gradingError && <AiErrorNotice code={gradingError} />}

      <div className='space-y-4'>
        {result?.details.map(({ evaluation, score, task }, index) => {
          const answer = answers[task.id];
          const show = submitted;

          return (
            <Card key={task.id}>
              <CardHeader>
                <CardTitle className='text-base leading-7'>
                  {index + 1}. {task.prompt ?? t('clozePrompt')}
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-3'>
                {task.type === 'single-choice' && (
                  <div className='grid gap-2 sm:grid-cols-2'>
                    {task.options.map((option) => {
                      const selected = answer === option.id;
                      return (
                        <button
                          className={cn(
                            'rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                            selected && 'border-primary bg-accent/50',
                            show && option.id === task.answer && 'border-success/50 bg-success/10',
                            show && selected && option.id !== task.answer && 'border-destructive/50 bg-destructive/10',
                          )}
                          disabled={submitted}
                          key={option.id}
                          onClick={() => setAnswer(task.id, option.id)}
                          type='button'
                        >
                          {option.text}
                        </button>
                      );
                    })}
                  </div>
                )}

                {task.type === 'multiple-choice' && (
                  <div className='grid gap-2 sm:grid-cols-2'>
                    {task.options.map((option) => {
                      const selected = Array.isArray(answer) && answer.includes(option.id);
                      const isAnswer = task.answers.includes(option.id);
                      return (
                        <button
                          className={cn(
                            'rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                            selected && 'border-primary bg-accent/50',
                            show && isAnswer && 'border-success/50 bg-success/10',
                            show && selected && !isAnswer && 'border-destructive/50 bg-destructive/10',
                          )}
                          disabled={submitted}
                          key={option.id}
                          onClick={() =>
                            setAnswer(
                              task.id,
                              selected
                                ? (Array.isArray(answer) ? answer : []).filter((id) => id !== option.id)
                                : [...(Array.isArray(answer) ? answer : []), option.id],
                            )
                          }
                          type='button'
                        >
                          {option.text}
                        </button>
                      );
                    })}
                  </div>
                )}

                {task.type === 'short-answer' && (
                  <Input
                    disabled={submitted}
                    onChange={(event) => setAnswer(task.id, event.target.value)}
                    placeholder={t('answerPlaceholder')}
                    value={typeof answer === 'string' ? answer : ''}
                  />
                )}

                {task.type === 'cloze' && (
                  <div className='space-y-3 text-base leading-8'>
                    <p className='whitespace-pre-wrap'>
                      {task.text.split(/(\{\{[^}]+\}\})/).map((part, partIndex) => {
                        const match = part.match(/^\{\{([^}]+)\}\}$/);
                        if (!match) return <span key={partIndex}>{part}</span>;
                        const blank = task.blanks.find((item) => item.id === match[1]);
                        if (!blank) return null;
                        const current =
                          answer && typeof answer === 'object' && !Array.isArray(answer) ? answer[blank.id] : '';
                        return (
                          <select
                            className='mx-1 rounded-lg border bg-background px-2 py-1 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring'
                            disabled={submitted}
                            key={blank.id}
                            onChange={(event) =>
                              setAnswer(task.id, {
                                ...(answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {}),
                                [blank.id]: event.target.value,
                              })
                            }
                            value={current ?? ''}
                          >
                            <option value=''>...</option>
                            {blank.options.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        );
                      })}
                    </p>
                  </div>
                )}

                {task.type === 'spot-error' && (
                  <div className='flex flex-wrap gap-1.5 text-base leading-8'>
                    {task.segments.map((segment) => {
                      const selected = Array.isArray(answer) && answer.includes(segment.id);
                      return (
                        <button
                          className={cn(
                            'rounded-md border px-2 py-1 transition-colors',
                            selected && 'border-primary bg-accent/60',
                            show && segment.error && 'border-success/50 bg-success/10',
                            show && selected && !segment.error && 'border-destructive/50 bg-destructive/10',
                          )}
                          disabled={submitted}
                          key={segment.id}
                          onClick={() =>
                            setAnswer(
                              task.id,
                              selected
                                ? (Array.isArray(answer) ? answer : []).filter((id) => id !== segment.id)
                                : [...(Array.isArray(answer) ? answer : []), segment.id],
                            )
                          }
                          type='button'
                        >
                          {segment.text}
                        </button>
                      );
                    })}
                  </div>
                )}

                {task.type === 'open-response' && (
                  <div className='space-y-2'>
                    <Textarea
                      disabled={submitted}
                      onChange={(event) => setAnswer(task.id, event.target.value)}
                      placeholder={t('answerPlaceholder')}
                      rows={5}
                      value={typeof answer === 'string' ? answer : ''}
                    />
                    <p className='text-xs text-muted-foreground'>{task.rubric}</p>
                  </div>
                )}

                {show && (
                  <div
                    className={cn(
                      'flex items-start gap-2 rounded-xl border p-3 text-sm',
                      score >= 60 ? 'border-success/30 bg-success/5' : 'border-destructive/30 bg-destructive/5',
                    )}
                  >
                    {score >= 60 ? (
                      <CheckCircle2 className='mt-0.5 size-4 shrink-0 text-success' />
                    ) : (
                      <XCircle className='mt-0.5 size-4 shrink-0 text-destructive' />
                    )}
                    <div className='min-w-0'>
                      <p className='font-medium'>
                        {task.type === 'open-response'
                          ? t('aiScore', { value: score })
                          : score >= 60
                            ? t('correct')
                            : t('incorrect')}
                      </p>
                      {evaluation?.comment && <p className='mt-1 text-muted-foreground'>{evaluation.comment}</p>}
                      {task.explanation && <p className='mt-1 text-muted-foreground'>{task.explanation}</p>}
                      {score < 60 && task.type === 'short-answer' && (
                        <p className='mt-1 text-muted-foreground'>
                          {t('accepted', { answers: task.accepted.join(' / ') })}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {submitted && result ? (
        <Card className='border-primary/30 bg-accent/20'>
          <CardContent className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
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
                <Link params={{ packId: pack.id }} to='/library/$packId'>
                  {t('toPack')}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Button className='w-full' disabled={answered === 0 || grading} onClick={() => void submit()} size='lg'>
          {grading ? <LoaderCircle className='animate-spin' /> : null}
          {grading ? t('grading') : t('submit')}
        </Button>
      )}
    </div>
  );
}
