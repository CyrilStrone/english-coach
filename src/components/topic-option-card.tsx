import { MasteryBadge } from '@local/components/mastery-badge';
import { Badge } from '@local/components/ui/badge';
import type { TopicSuggestionReason } from '@local/features/progress/progress';
import type { TopicConfig } from '@local/features/topics/topics.schema';
import { cn, localizedText } from '@local/lib/utils';

import { useTranslation } from 'react-i18next';

/** One topic card for every setup page: practice, cards, and theory. */
export function TopicOptionCard({
  topic,
  active,
  mastery,
  attempts,
  reason,
  onSelect,
}: {
  topic: TopicConfig;
  active: boolean;
  mastery: number | null;
  attempts: number;
  reason?: TopicSuggestionReason;
  onSelect: () => void;
}) {
  const { i18n, t } = useTranslation('translation', { keyPrefix: 'topicCard' });

  return (
    <button
      aria-pressed={active}
      className={cn(
        'w-full rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow]',
        active
          ? 'border-primary/50 bg-accent/40 shadow-sm ring-1 ring-primary/10'
          : 'bg-background hover:border-primary/30 hover:bg-accent/20',
      )}
      onClick={onSelect}
      type='button'
    >
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          <p className='font-medium'>{localizedText(topic.title, i18n.language)}</p>
          <p className='mt-1 text-sm leading-6 text-muted-foreground'>
            {localizedText(topic.description, i18n.language)}
          </p>
        </div>
        <div className='flex shrink-0 flex-col items-end gap-2'>
          <div className='flex flex-wrap items-center justify-end gap-1.5'>
            {reason && <Badge variant='outline'>{t(`reasons.${reason}`)}</Badge>}
            <Badge variant={active ? 'default' : 'outline'}>{topic.level}</Badge>
          </div>
          <MasteryBadge attempts={attempts} value={mastery} />
        </div>
      </div>
      <div className='mt-3 flex flex-wrap gap-1.5'>
        {topic.rules.map((rule) => (
          <Badge key={rule.id} variant='secondary'>
            {rule.name}
          </Badge>
        ))}
      </div>
    </button>
  );
}
