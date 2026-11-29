import { ResultShell } from '@local/components/result-shell';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import type { CardSession } from '@local/features/cards/cards.schema';
import { getTopic } from '@local/features/topics/topics.registry';
import { formatDate, formatDuration, localizedText } from '@local/lib/utils';

import { Link } from '@tanstack/react-router';
import { ArrowRight, Play, RotateCcw, Settings2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function CardsResult({
  session,
  busy,
  onAgain,
  onSetup,
}: {
  session: CardSession;
  busy?: boolean;
  onAgain: () => void;
  onSetup: () => void;
}) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'cards.result' });
  const { t: tCards } = useTranslation('translation', { keyPrefix: 'cards' });
  const mistakes = session.answers.filter((answer) => !answer.correct);
  const notCompleted = session.status !== 'completed';
  const totalCards = session.deck?.cards.length ?? session.cardCount;
  const topics = session.topicIds
    .map((topicId) => getTopic(topicId))
    .filter((topic): topic is NonNullable<typeof topic> => Boolean(topic));
  const eyebrow =
    session.mode === 'review'
      ? t('modeReview')
      : topics.map((topic) => localizedText(topic.title, i18n.language)).join(', ');

  const byTopic = new Map<string, { correct: number; total: number }>();
  for (const answer of session.answers) {
    const entry = byTopic.get(answer.topicId) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (answer.correct) entry.correct += 1;
    byTopic.set(answer.topicId, entry);
  }

  return (
    <ResultShell
      actions={<Badge variant='outline'>{session.level}</Badge>}
      description={`${formatDate(session.completedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}${session.durationSec > 0 ? ` · ${formatDuration(session.durationSec, i18n.language)}` : ''}`}
      eyebrow={eyebrow || undefined}
      meta={[session.providerLabel, session.model].filter(Boolean).join(' · ') || undefined}
      score={session.score}
      scoreLabel={t('score')}
      stats={
        <>
          <div className='grid w-full grid-cols-2 gap-2 text-left'>
            <div className='rounded-xl border bg-muted/30 p-3'>
              <p className='text-[11px] text-muted-foreground'>{t('correct')}</p>
              <p className='text-xl font-semibold tabular-nums'>
                {session.correctCount} / {session.cardCount}
              </p>
            </div>
            <div className='rounded-xl border bg-muted/30 p-3'>
              <p className='text-[11px] text-muted-foreground'>{t('mode')}</p>
              <p className='text-sm font-semibold'>{session.mode === 'review' ? t('modeReview') : t('modeTopic')}</p>
            </div>
          </div>
          {notCompleted && (
            <div className='flex w-full flex-col items-start gap-1 rounded-xl border border-warning/30 bg-warning/5 p-3 text-left'>
              <Badge variant='warning'>{tCards('recent.incomplete')}</Badge>
              <p className='text-xs text-muted-foreground'>
                {t('cardsDone', { done: session.cardCount, total: totalCards })}
              </p>
            </div>
          )}
        </>
      }
      title={tCards('result.title')}
    >
      <Card>
        <CardHeader>
          <CardTitle>{t('byTopic')}</CardTitle>
          <CardDescription>{t('byTopicHint')}</CardDescription>
        </CardHeader>
        <CardContent className='space-y-2'>
          {[...byTopic.entries()].map(([topicId, stats]) => {
            const topic = getTopic(topicId);

            return (
              <div
                className='flex items-center justify-between gap-3 rounded-xl border bg-muted/20 px-4 py-3'
                key={topicId}
              >
                <div className='flex min-w-0 items-center gap-2'>
                  <p className='truncate text-sm font-medium'>
                    {topic ? localizedText(topic.title, i18n.language) : topicId}
                  </p>
                  {topic && <Badge variant='outline'>{topic.level}</Badge>}
                </div>
                <span className='shrink-0 text-sm font-semibold tabular-nums'>
                  {stats.correct} / {stats.total}
                </span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('mistakes')}</CardTitle>
          <CardDescription>
            {mistakes.length === 0 ? t('noMistakes') : t('mistakesHint', { count: mistakes.length })}
          </CardDescription>
        </CardHeader>
        {mistakes.length > 0 && (
          <CardContent className='space-y-3'>
            {mistakes.map((answer) => (
              <div className='rounded-2xl border p-4' key={answer.cardId}>
                <div className='flex items-start gap-2'>
                  <X className='mt-0.5 size-4 shrink-0 text-destructive' />
                  <p className='font-serif text-base leading-7'>{answer.sentence}</p>
                </div>
                <div className='mt-3 grid gap-2 text-sm sm:grid-cols-2'>
                  <p className='rounded-lg bg-destructive/5 px-3 py-2 text-destructive'>
                    {t('yourAnswer')}: {answer.given || t('empty')}
                  </p>
                  <p className='rounded-lg bg-success/5 px-3 py-2 text-success'>
                    {t('expectedAnswer')}: {answer.expected}
                  </p>
                </div>
                <p className='mt-2 text-sm leading-6 text-muted-foreground'>{answer.explanation}</p>
              </div>
            ))}
          </CardContent>
        )}
      </Card>

      <div className='flex flex-col gap-2 sm:flex-row sm:justify-end'>
        <Button disabled={busy} onClick={onSetup} variant='outline'>
          <Settings2 />
          {t('setup')}
        </Button>
        <Button disabled={busy} onClick={onAgain} variant='outline'>
          {notCompleted ? <Play /> : <RotateCcw />}
          {notCompleted ? t('continue') : t('again')}
        </Button>
        <Button asChild>
          <Link to='/progress'>
            {t('progress')}
            <ArrowRight />
          </Link>
        </Button>
      </div>
    </ResultShell>
  );
}
