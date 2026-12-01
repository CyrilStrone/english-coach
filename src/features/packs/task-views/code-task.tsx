import { CodeBlock } from '@local/components/ui/code-block';
import { Input } from '@local/components/ui/input';
import { Textarea } from '@local/components/ui/textarea';
import { cn } from '@local/lib/utils';

import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, CodeTask } from './types';

export function CodeTaskView({ answer, disabled, large, onChange, task }: BaseTaskViewProps & { task: CodeTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'packTest' });
  const value = typeof answer === 'string' ? answer : '';
  const multiline = task.type === 'code-block';

  return (
    <div className='space-y-3'>
      <p className='text-xs leading-5 text-muted-foreground'>{multiline ? t('codeBlockHint') : t('codeLineHint')}</p>

      {task.snippet && <CodeBlock code={task.snippet} language={task.language} />}

      {multiline ? (
        <Textarea
          autoCapitalize='off'
          autoComplete='off'
          autoCorrect='off'
          className={cn('min-h-40 font-mono leading-6', large ? 'text-base' : 'text-sm')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Tab' || event.shiftKey || disabled) return;
            event.preventDefault();

            const field = event.currentTarget;
            const start = field.selectionStart;
            const end = field.selectionEnd;
            onChange(`${value.slice(0, start)}  ${value.slice(end)}`);
            window.requestAnimationFrame(() => field.setSelectionRange(start + 2, start + 2));
          }}
          placeholder={t('codePlaceholder')}
          spellCheck={false}
          value={value}
        />
      ) : (
        <Input
          autoCapitalize='off'
          autoComplete='off'
          autoCorrect='off'
          className={cn('font-mono', large && 'text-lg')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('codePlaceholder')}
          spellCheck={false}
          value={value}
        />
      )}

      <p className='text-xs text-muted-foreground'>{t('codeHint')}</p>
    </div>
  );
}
