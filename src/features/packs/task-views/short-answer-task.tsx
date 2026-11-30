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
    <Input
      autoComplete='off'
      className={large ? 'max-w-2xl text-lg' : 'max-w-xl'}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      placeholder={t('answerPlaceholder')}
      value={typeof answer === 'string' ? answer : ''}
    />
  );
}
