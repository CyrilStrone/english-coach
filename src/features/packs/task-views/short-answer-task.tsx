import { Input } from '@local/components/ui/input';

import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, ShortAnswerTask } from './types';

export function ShortAnswerTaskView({
  answer,
  disabled,
  large,
  onChange,
}: BaseTaskViewProps & { task: ShortAnswerTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'packTest' });

  return (
    <div className='space-y-2'>
      <p className='text-xs leading-5 text-muted-foreground'>{t('shortAnswerHint')}</p>
      <Input
        autoComplete='off'
        className={large ? 'text-lg' : undefined}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t('answerPlaceholder')}
        value={typeof answer === 'string' ? answer : ''}
      />
    </div>
  );
}
