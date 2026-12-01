import { cn } from '@local/lib/utils';

import { Fragment, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, SpotErrorTask } from './types';

/**
 * Segments usually arrive without their trailing space. Keep the sentence
 * flowing as one paragraph while still separating adjacent words.
 */
function needsSpace(current: string, next: string | undefined) {
  if (!next) return false;
  if (/\s$/.test(current) || /^\s/.test(next)) return false;
  return !/^[,.;:!?…»)\]]/.test(next);
}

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
  const singleError = task.segments.filter((segment) => segment.error).length === 1;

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

  return (
    <div className='space-y-3'>
      <p className='text-xs leading-5 text-muted-foreground'>{singleError ? t('spotHint') : t('spotHintMultiple')}</p>

      <div
        className={cn(
          'whitespace-normal',
          large ? 'font-serif text-2xl leading-relaxed sm:text-3xl' : 'text-base leading-8',
        )}
      >
        {task.segments.map((segment, index) => {
          const selected = selectedIds.includes(segment.id);
          const toggle = () => {
            if (disabled) return;
            if (singleError) {
              onChange(selected ? [] : [segment.id]);
              return;
            }
            onChange(selected ? selectedIds.filter((id) => id !== segment.id) : [...selectedIds, segment.id]);
          };

          return (
            <Fragment key={segment.id}>
              {/* biome-ignore lint/a11y/useSemanticElements: a button renders as inline-block and cannot wrap across lines; this span keeps button semantics. */}
              <span
                aria-disabled={disabled || undefined}
                aria-pressed={selected}
                className={cn(
                  'inline -mx-0.5 cursor-pointer rounded-md border-b-2 px-0.5 text-start font-medium transition-colors [box-decoration-break:clone] active:bg-accent/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  !disabled && 'border-transparent hover:border-primary/40 hover:bg-accent/50',
                  selected && 'border-primary bg-accent/60',
                  showResult && segment.error && 'border-success bg-success/10 text-success',
                  showResult && selected && !segment.error && 'border-destructive bg-destructive/10 text-destructive',
                  showResult && !selected && !segment.error && 'opacity-60',
                  disabled && 'cursor-default',
                )}
                onClick={toggle}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  toggle();
                }}
                role='button'
                tabIndex={disabled ? -1 : 0}
              >
                {segment.text}
              </span>
              {needsSpace(segment.text, task.segments[index + 1]?.text) ? ' ' : null}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
