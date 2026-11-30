import { cn } from '@local/lib/utils';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, SpotErrorTask } from './types';

export function SpotErrorTaskView({
  answer,
  disabled,
  large,
  onChange,
  onEnter,
  showResult,
  task,
}: BaseTaskViewProps & { task: SpotErrorTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'packTest' });
  const selectedIds = Array.isArray(answer) ? answer : [];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !onEnter) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a, input, textarea, select, [role="button"], [role="menuitem"]')) return;
      event.preventDefault();
      onEnter();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnter]);

  const enterHint = onEnter ? (showResult ? t('enterNext') : t('enterCheck')) : null;

  return (
    <div className='space-y-3'>
      <div
        className={cn(
          'flex flex-wrap items-center gap-1.5',
          large ? 'font-serif text-2xl leading-relaxed sm:text-3xl' : 'text-base leading-8',
        )}
      >
        {task.segments.map((segment) => {
          const selected = selectedIds.includes(segment.id);
          return (
            <button
              className={cn(
                'rounded-lg border-b-2 px-1.5 py-0.5 font-medium transition-colors',
                !disabled && 'border-transparent hover:border-primary/40 hover:bg-accent/50',
                selected && 'border-primary bg-accent/60',
                showResult && segment.error && 'border-success bg-success/10 text-success',
                showResult && selected && !segment.error && 'border-destructive bg-destructive/10 text-destructive',
                showResult && !selected && !segment.error && 'opacity-60',
                disabled && 'cursor-default',
              )}
              disabled={disabled}
              key={segment.id}
              onClick={(event) => {
                onChange(selected ? selectedIds.filter((id) => id !== segment.id) : [...selectedIds, segment.id]);
                event.currentTarget.blur();
              }}
              type='button'
            >
              {segment.text}
            </button>
          );
        })}
      </div>
      <p className='text-xs text-muted-foreground'>
        {t('spotHint')}
        {enterHint ? ` · ${enterHint}` : ''}
      </p>
    </div>
  );
}
