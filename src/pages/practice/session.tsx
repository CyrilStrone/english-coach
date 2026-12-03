import { AiErrorNotice } from '@local/components/ai-error-notice';
import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { Textarea } from '@local/components/ui/textarea';
import { type AiErrorCode, AiServiceError, asAiErrorCode } from '@local/features/ai/ai.errors';
import { evaluatePractice } from '@local/features/practice/practice-ai';
import { isApiKeyRequired, toProviderConfig } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, LoaderCircle, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function PagePracticeSession() {
  const { sessionId } = useParams({ strict: false }) as { sessionId?: string };
  const { t } = useTranslation('translation', { keyPrefix: 'practicePage' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { activePack } = useSubject();
  const { practiceSessions, settings } = useStorage();
  const { data: sessionRows } = useLiveQuery((q) => q.from({ session: practiceSessions }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const session = (sessionRows ?? []).find((row) => row.packId === activePack?.id && row.id === sessionId);
  const [answer, setAnswer] = useState('');
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<AiErrorCode | null>(null);

  useEffect(() => {
    if (session) setAnswer(session.answer);
  }, [session]);

  const appSettings = settingsRows?.find((row) => row.id === 'app');
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  if (!activePack) return null;

  if (!session) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('session.notFound')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/practice'>{tCommon('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const entries = session.entryIds
    .map((id) => activePack.config.catalog.find((entry) => entry.id === id))
    .filter((entry) => entry !== undefined);
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const submitted = Boolean(session.evaluation);
  const canSubmit = providerReady && !grading && !submitted && answer.trim().length > 0;

  const submit = async () => {
    if (!appSettings || !canSubmit) return;

    setGrading(true);
    setError(null);
    try {
      const evaluation = await evaluatePractice({
        answer,
        apiKey,
        config: toProviderConfig(appSettings),
        entries,
        kind: session.kind,
        minWords: session.minWords,
        pack: activePack,
        prompt: session.prompt,
        reference: session.reference,
        rubric: session.rubric,
        source: session.source,
      });
      const now = new Date().toISOString();

      await practiceSessions
        .update(session.id, (draft) => {
          draft.answer = answer;
          draft.completedAt = now;
          draft.evaluation = evaluation;
          draft.updatedAt = now;
        })
        .when('settled');
    } catch (reason) {
      setError(asAiErrorCode(reason instanceof AiServiceError ? reason.code : 'unknown'));
    } finally {
      setGrading(false);
    }
  };

  const again = async () => {
    const now = new Date().toISOString();
    await practiceSessions
      .update(session.id, (draft) => {
        draft.answer = '';
        draft.updatedAt = now;
        delete draft.completedAt;
        delete draft.evaluation;
      })
      .when('settled');
    setAnswer('');
  };

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link to='/practice'>
          <ArrowLeft />
          {t('session.back')}
        </Link>
      </Button>

      <PageHeader
        actions={
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant='secondary'>{t(`kinds.${session.kind}`)}</Badge>
            <Badge variant='outline'>{session.level}</Badge>
            {session.minWords > 0 && (
              <Badge variant='outline'>{t('session.minWords', { value: session.minWords })}</Badge>
            )}
          </div>
        }
        description={entries.map((entry) => entry.title).join(' · ') || t(`kinds.${session.kind}`)}
        eyebrow={activePack.title}
        title={session.title}
      />

      <Card>
        <CardContent className='space-y-4 pt-5'>
          <div className='space-y-2'>
            <p className='text-sm font-medium'>{t('session.task')}</p>
            <p className='leading-7 whitespace-pre-wrap'>{session.prompt}</p>
            {session.source && (
              <div className='rounded-xl border-s-2 border-primary/40 bg-muted/30 p-4 font-serif text-lg leading-relaxed whitespace-pre-wrap'>
                {session.source}
              </div>
            )}
          </div>

          <div className='space-y-2'>
            <Textarea
              className='min-h-48'
              disabled={submitted || grading}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder={t('session.placeholder')}
              value={answer}
            />
            <div className='flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground'>
              <span>
                {tCommon('words')}: {words}
                {session.minWords > 0 ? ` / ${session.minWords}` : ''}
              </span>
            </div>
            <p className='text-xs leading-5 text-muted-foreground'>{session.rubric}</p>
          </div>

          {error && <AiErrorNotice code={error} />}

          {!providerReady && !submitted && <AiErrorNotice code='missing_config' title={tCommon('aiNotConfigured')} />}

          {submitted && session.evaluation ? (
            <div className='space-y-3'>
              <div
                className={
                  session.evaluation.score >= 60
                    ? 'rounded-xl border border-success/30 bg-success/5 p-3'
                    : 'rounded-xl border border-destructive/30 bg-destructive/5 p-3'
                }
              >
                <div className='flex items-center gap-2'>
                  {session.evaluation.score >= 60 ? (
                    <CheckCircle2 className='size-4 shrink-0 text-success' />
                  ) : (
                    <XCircle className='size-4 shrink-0 text-destructive' />
                  )}
                  <p className='font-medium'>{t('session.score', { value: session.evaluation.score })}</p>
                </div>
                <p className='mt-1 text-sm text-muted-foreground'>{session.evaluation.comment}</p>
              </div>

              {session.reference && (
                <div className='space-y-2'>
                  <p className='text-sm font-medium'>{t('session.reference')}</p>
                  <div className='rounded-xl border bg-muted/30 p-4 text-sm leading-7 whitespace-pre-wrap'>
                    {session.reference}
                  </div>
                </div>
              )}

              <Button onClick={() => void again()} variant='outline'>
                <RotateCcw />
                {t('session.again')}
              </Button>
            </div>
          ) : (
            <Button className='w-full' disabled={!canSubmit} onClick={() => void submit()} size='lg'>
              {grading ? <LoaderCircle className='animate-spin' /> : null}
              {grading ? t('session.grading') : t('session.submit')}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
