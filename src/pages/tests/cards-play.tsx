import { Button } from '@local/components/ui/button';
import type { Card, CardAnswer } from '@local/features/cards/cards.schema';
import { getCardAnswer, getCardSentence, gradeCard, normalizeCardValue } from '@local/features/cards/cards.service';
import { cn } from '@local/lib/utils';

import { ArrowRight, Check, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function CardsPlay({
  card,
  number,
  total,
  onAnswered,
  onNext,
}: {
  card: Card;
  number: number;
  total: number;
  onAnswered: (answer: CardAnswer) => void;
  onNext: () => void;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'cards.game' });
  const [selected, setSelected] = useState<number | null>(null);
  const answeredRef = useRef(false);

  const expected = getCardAnswer(card);
  const answered = selected !== null;
  const options = card.type === 'fill' ? card.options : card.segments.map((segment) => segment.text);
  const given = selected === null ? '' : (options[selected] ?? '');
  const correct = answered && gradeCard(card, given);
  const last = number === total;

  const choose = (index: number) => {
    if (answeredRef.current) return;

    const value = options[index];
    if (value === undefined) return;

    answeredRef.current = true;
    setSelected(index);
    onAnswered({
      cardId: card.id,
      topicId: card.topicId,
      ruleId: card.ruleId,
      type: card.type,
      correct: gradeCard(card, value),
      given: value,
      expected,
      sentence: getCardSentence(card),
      explanation: card.explanation,
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && answeredRef.current) {
        event.preventDefault();
        onNext();
        return;
      }
      if (answeredRef.current) return;

      if (card.type !== 'fill') return;

      const index = Number.parseInt(event.key, 10) - 1;
      if (Number.isInteger(index)) choose(index);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between gap-3'>
        <p className='text-sm font-medium'>{t('progress', { current: number, total })}</p>
        <p className='text-xs text-muted-foreground'>{card.type === 'fill' ? t('fillPrompt') : t('spotPrompt')}</p>
      </div>

      <div className='relative overflow-hidden rounded-3xl border bg-card p-6 shadow-sm sm:p-8'>
        <div aria-hidden='true' className='surface-grid pointer-events-none absolute inset-0 opacity-40' />
        <div className='relative'>
          {card.type === 'fill' ? (
            <p className='whitespace-pre-wrap font-serif text-2xl leading-relaxed sm:text-3xl'>
              {card.sentence.split('___').map((part, index, parts) => (
                <span key={`${card.id}-part-${index}`}>
                  {part}
                  {index < parts.length - 1 && (
                    <span
                      className={cn(
                        'mx-1 inline-flex min-w-24 justify-center rounded-lg border-b-2 px-3 py-0.5 align-middle',
                        !answered && 'border-primary/40 bg-accent/40 text-primary',
                        answered && correct && 'border-success bg-success/10 text-success',
                        answered && !correct && 'border-destructive bg-destructive/10 text-destructive',
                      )}
                    >
                      {answered ? given : '…'}
                    </span>
                  )}
                </span>
              ))}
            </p>
          ) : (
            <div className='flex flex-wrap items-center gap-1.5 font-serif text-2xl leading-relaxed sm:text-3xl'>
              {card.segments.map((segment, index) => {
                const isSelected = selected === index;
                const isAnswer = segment.error;

                return (
                  <button
                    className={cn(
                      'rounded-lg border-b-2 px-1.5 py-0.5 transition-colors',
                      !answered && 'border-transparent hover:border-primary/40 hover:bg-accent/50',
                      answered && isAnswer && 'border-success bg-success/10 text-success',
                      answered && isSelected && !isAnswer && 'border-destructive bg-destructive/10 text-destructive',
                    )}
                    disabled={answered}
                    key={`${card.id}-segment-${index}`}
                    onClick={() => choose(index)}
                    type='button'
                  >
                    {segment.text}
                  </button>
                );
              })}
            </div>
          )}

          {card.type === 'fill' && (
            <div className='mt-6 grid gap-2 sm:grid-cols-2'>
              {card.options.map((option, index) => {
                const isSelected = selected === index;
                const isAnswer = normalizeCardValue(option) === normalizeCardValue(expected);

                return (
                  <button
                    className={cn(
                      'flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors',
                      !answered && 'hover:border-primary/40 hover:bg-accent/40',
                      answered && isAnswer && 'border-success bg-success/10 text-success',
                      answered && isSelected && !isAnswer && 'border-destructive bg-destructive/10 text-destructive',
                      answered && !isAnswer && !isSelected && 'opacity-60',
                    )}
                    disabled={answered}
                    key={`${card.id}-option-${index}`}
                    onClick={() => choose(index)}
                    type='button'
                  >
                    <span className='flex size-6 shrink-0 items-center justify-center rounded-md border text-[11px] text-muted-foreground'>
                      {index + 1}
                    </span>
                    <span className='min-w-0 flex-1'>{option === '∅' ? t('zeroArticle') : option}</span>
                    {answered && isAnswer && <Check className='size-4 shrink-0' />}
                    {answered && isSelected && !isAnswer && <X className='size-4 shrink-0' />}
                  </button>
                );
              })}
            </div>
          )}

          {answered && (
            <div
              aria-live='polite'
              className={cn(
                'mt-6 rounded-xl border p-4',
                correct ? 'border-success/30 bg-success/5' : 'border-destructive/30 bg-destructive/5',
              )}
            >
              <p className={cn('text-sm font-medium', correct ? 'text-success' : 'text-destructive')}>
                {correct ? t('correct') : t('incorrect')}
              </p>
              {!correct && <p className='mt-1 text-sm'>{t('expected', { answer: expected })}</p>}
              <p className='mt-2 text-sm leading-6 text-muted-foreground'>{card.explanation}</p>
            </div>
          )}
        </div>
      </div>

      <div className='flex items-center justify-between gap-3'>
        <p className='text-xs text-muted-foreground'>
          {card.type === 'fill' ? t('keyboardHintFill') : t('keyboardHintSpot')}
        </p>
        <Button disabled={!answered} onClick={onNext}>
          {last ? t('finish') : t('next')}
          <ArrowRight />
        </Button>
      </div>
    </div>
  );
}
