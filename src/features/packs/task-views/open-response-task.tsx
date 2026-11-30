import { Textarea } from '@local/components/ui/textarea';

import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, OpenResponseTask } from './types';

export function OpenResponseTaskView({
  answer,
  disabled,
  large,
  onChange,
  task,
}: BaseTaskViewProps & { task: OpenResponseTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'packTest' });
  const value = typeof answer === 'string' ? answer : '';
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className='space-y-2'>
      <Textarea
        className={large ? 'min-h-40 text-base' : undefined}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t('answerPlaceholder')}
        rows={5}
        value={value}
      />
      <div className='flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground'>
        <p>{task.rubric}</p>
        <p className='shrink-0 tabular-nums'>
          {words}
          {task.minWords > 0 ? ` / ${task.minWords}` : ''} {t('words')}
        </p>
      </div>
    </div>
  );
}
