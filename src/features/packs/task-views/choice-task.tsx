import { cn } from '@local/lib/utils';

import { Check, X } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, ChoiceTask } from './types';

export function ChoiceTaskView({
  answer,
  disabled,
  large,
  onChange,
  onEnter,
  shortcuts = true,
  showResult,
  task,
}: BaseTaskViewProps & { task: ChoiceTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'packTest' });
  const options = task.options;
  const multiple = task.type === 'multiple-choice';
  const selectedIds = multiple ? (Array.isArray(answer) ? answer : []) : typeof answer === 'string' ? [answer] : [];
  const answerIds = multiple ? task.answers : [task.answer];

  const choose = (optionId: string) => {
    if (disabled) return;

    if (multiple) {
      onChange(
        selectedIds.includes(optionId) ? selectedIds.filter((id) => id !== optionId) : [...selectedIds, optionId],
      );
      return;
    }

    onChange(optionId);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input, textarea, select, [role="button"], [role="menuitem"]')) return;
        if (onEnter) {
          event.preventDefault();
          onEnter();
        }
        return;
      }

      if (disabled) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (!shortcuts) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const index = Number.parseInt(event.key, 10) - 1;
      const option = options[index];
      if (!option) return;

      event.preventDefault();
      if (multiple) {
        onChange(
          selectedIds.includes(option.id) ? selectedIds.filter((id) => id !== option.id) : [...selectedIds, option.id],
        );
      } else {
        onChange(option.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, multiple, onChange, onEnter, options, selectedIds, shortcuts]);

  const hint = multiple ? t('chooseAll') : t('chooseOne');

  return (
    <div className='space-y-3'>
      <p className='text-xs leading-5 text-muted-foreground'>{hint}</p>

      <div className='grid gap-2 sm:grid-cols-2'>
        {options.map((option, index) => {
          const selected = selectedIds.includes(option.id);
          const correct = answerIds.includes(option.id);

          return (
            <button
              className={cn(
                'flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-left text-sm font-medium transition-[color,background-color,border-color,transform] active:scale-[0.99]',
                large && 'py-4 text-base',
                !disabled && 'hover:border-primary/40 hover:bg-accent/40',
                selected && 'border-primary bg-accent/50',
                showResult && correct && 'border-success/50 bg-success/10 text-success',
                showResult && selected && !correct && 'border-destructive/50 bg-destructive/10 text-destructive',
                showResult && !selected && !correct && 'opacity-60',
              )}
              disabled={disabled}
              key={option.id}
              onClick={(event) => {
                choose(option.id);
                event.currentTarget.blur();
              }}
              type='button'
            >
              <span className='flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs text-muted-foreground'>
                {index + 1}
              </span>
              <span className='min-w-0 flex-1'>{option.text}</span>
              {showResult && correct && <Check className='size-4 shrink-0' />}
              {showResult && selected && !correct && <X className='size-4 shrink-0' />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
