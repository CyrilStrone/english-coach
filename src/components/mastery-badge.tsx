import { Badge } from '@local/components/ui/badge';
import { getMasteryBand, getMasteryConfidence, type MasteryBand } from '@local/features/scoring/scoring';
import { cn } from '@local/lib/utils';

import { useTranslation } from 'react-i18next';

const MASTERY_VARIANT: Record<
  MasteryBand,
  'outline' | 'destructive' | 'warning' | 'secondary' | 'default' | 'success'
> = {
  new: 'outline',
  needs_review: 'destructive',
  developing: 'warning',
  good: 'secondary',
  strong: 'default',
  mastered: 'success',
};

export function MasteryBadge({
  value,
  attempts,
  className,
}: {
  value: number | null;
  attempts?: number;
  className?: string;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'mastery' });
  const band = getMasteryBand(value);
  const display = value === null ? '—' : `${value}%`;
  const confidence = getMasteryConfidence(attempts ?? (value === null ? 0 : 1));
  const description =
    value === null ? t('noData') : `${t('aria', { value: display })} · ${t(`confidence.${confidence}`)}`;

  return (
    <Badge
      aria-label={description}
      className={cn('gap-1.5', className)}
      title={description}
      variant={MASTERY_VARIANT[band]}
    >
      <span className='text-[10px] font-medium tracking-wide uppercase opacity-70'>{t('label')}</span>
      <span className='font-semibold tabular-nums'>{display}</span>
    </Badge>
  );
}
