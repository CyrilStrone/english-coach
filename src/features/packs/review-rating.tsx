import { Button } from '@local/components/ui/button';
import { isFirstReviewToday, latestReviewForEntry, nextReview } from '@local/features/packs/packs.review';
import type { PackAttempt, PackReview, ReviewRating } from '@local/features/packs/packs.schema';
import { useStorage } from '@local/features/storage/storage.provider';
import { formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const RATINGS: ReviewRating[] = ['again', 'hard', 'good', 'easy'];

export function ReviewRatingPanel({
  attempt,
  onUpdated,
}: {
  attempt: PackAttempt;
  onUpdated: (review: PackReview) => void;
}) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'packTest.review' });
  const { packAttempts } = useStorage();
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: packAttempts }));
  const [review, setReview] = useState<PackReview | undefined>(attempt.review);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setReview(attempt.review);
  }, [attempt.review]);

  const attempts = (attemptRows ?? []).filter((row) => row.packId === attempt.packId);
  const now = new Date();
  const previous = latestReviewForEntry(attempts, attempt.entryId, attempt.id);
  const firstToday = isFirstReviewToday(attempts, attempt.entryId, now, attempt.id);

  const rate = async (rating: ReviewRating) => {
    if (saving) return;

    const ratedAt = new Date();
    const counted = isFirstReviewToday(attempts, attempt.entryId, ratedAt, attempt.id);
    const next: PackReview = {
      ...nextReview(previous, rating, ratedAt),
      counted,
      rating,
    };

    setSaving(true);
    try {
      await packAttempts
        .update(attempt.id, (draft) => {
          draft.review = next;
        })
        .when('settled');
      setReview(next);
      onUpdated(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className='space-y-3 rounded-xl border bg-muted/25 p-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='text-sm font-medium'>{t('title')}</p>
        {review?.counted ? (
          <p className='text-xs text-muted-foreground'>
            {t('next', {
              date: formatDate(review.dueAt, i18n.language, { dateStyle: 'medium' }),
            })}
          </p>
        ) : null}
      </div>

      <div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
        {RATINGS.map((rating) => {
          const interval = nextReview(previous, rating, now).intervalDays;
          const selected = review?.rating === rating;

          return (
            <Button
              className='h-auto flex-col gap-0.5 py-2'
              disabled={saving}
              key={rating}
              onClick={() => void rate(rating)}
              type='button'
              variant={selected ? 'default' : 'outline'}
            >
              <span className='text-sm font-medium'>{t(`rating.${rating}`)}</span>
              <span className='text-[11px] font-normal opacity-70'>{t('days', { value: interval })}</span>
            </Button>
          );
        })}
      </div>

      {!firstToday && <p className='text-xs leading-5 text-muted-foreground'>{t('extra')}</p>}
    </div>
  );
}
