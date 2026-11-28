import { Button } from '@local/components/ui/button';
import { parseSentence } from '@local/features/tests/cloze';
import type { TheoryRuleTask } from '@local/features/theory-drills/theory-drill.schema';
import { cn } from '@local/lib/utils';

import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

function DraggableToken({
  token,
  selected,
  disabled,
  onSelect,
}: {
  token: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: token,
    disabled,
  });

  return (
    <button
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-xs transition-[background-color,border-color,box-shadow,transform] hover:border-primary/40 hover:bg-accent/50',
        selected && 'border-primary bg-accent text-accent-foreground ring-2 ring-primary/15',
        isDragging && 'opacity-40',
        disabled && 'cursor-default opacity-70',
      )}
      disabled={disabled}
      onClick={onSelect}
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      type='button'
      {...listeners}
      {...attributes}
      aria-pressed={selected}
    >
      <GripVertical className='size-3.5 text-muted-foreground' />
      {token}
    </button>
  );
}

function RuleBlank({
  blankId,
  number,
  value,
  disabled,
  onRemove,
  onPlace,
}: {
  blankId: string;
  number: number;
  value?: string;
  disabled?: boolean;
  onRemove: () => void;
  onPlace: (token: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: blankId, disabled });
  const { t } = useTranslation('translation', { keyPrefix: 'theoryDrill.session' });

  return (
    <button
      aria-label={t('blank', { number, value: value ?? t('empty') })}
      className={cn(
        'mx-1 inline-flex min-h-8 min-w-20 max-w-full items-center justify-center gap-1 rounded-lg border border-dashed px-2.5 py-0.5 align-middle text-sm font-medium leading-none transition-colors',
        value
          ? 'border-primary/40 bg-accent/60 text-accent-foreground'
          : 'border-muted-foreground/40 bg-muted/30 text-muted-foreground hover:border-primary/50 hover:bg-accent/30',
        isOver && 'border-primary bg-primary/10 ring-2 ring-primary/20',
        disabled && 'cursor-default',
      )}
      disabled={disabled}
      onClick={onRemove}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const token = event.dataTransfer.getData('text/plain');
        if (token) onPlace(token);
      }}
      ref={setNodeRef}
      type='button'
    >
      {value ? (
        <>
          <span className='truncate'>{value}</span>
          {!disabled && <X className='size-3 shrink-0 text-muted-foreground' />}
        </>
      ) : (
        <span className='text-xs'>···</span>
      )}
    </button>
  );
}

export function RuleTaskCard({
  task,
  answers,
  locked,
  onChange,
  onReset,
}: {
  task: TheoryRuleTask;
  answers: Record<string, string>;
  locked?: boolean;
  onChange: (blankId: string, value: string | null) => void;
  onReset: () => void;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'theoryDrill.session' });
  const [selected, setSelected] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const usedValues = new Set(task.blanks.map((blank) => answers[blank.id]).filter(Boolean));
  const unusedTokens = task.options.filter((option) => !usedValues.has(option));

  const place = (blankId: string, token: string) => {
    if (locked || !task.options.includes(token)) return;
    onChange(blankId, token);
    setSelected(null);
    setAnnouncement(t('placed', { word: token }));
  };

  const remove = (blankId: string) => {
    if (locked) return;
    if (selected) {
      place(blankId, selected);
      return;
    }
    if (!answers[blankId]) return;
    onChange(blankId, null);
    setAnnouncement(t('removed'));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveToken(null);
    const overId = event.over?.id;
    const token = event.active.id;
    if (typeof overId === 'string' && typeof token === 'string') {
      place(overId, token);
    }
  };

  const blankNumber = new Map(task.blanks.map((blank, index) => [blank.id, index + 1]));

  return (
    <div className='space-y-3'>
      <p className='text-sm font-medium'>{task.instruction}</p>

      <div className='rounded-xl border border-dashed bg-muted/25 p-3'>
        <div className='mb-2 flex items-center justify-between gap-2'>
          <p className='text-[11px] font-medium tracking-wide text-muted-foreground uppercase'>{t('bank')}</p>
          <Button
            disabled={locked || task.blanks.every((blank) => !answers[blank.id])}
            onClick={() => {
              onReset();
              setSelected(null);
              setAnnouncement('');
            }}
            size='sm'
            type='button'
            variant='ghost'
          >
            <RotateCcw />
            {t('reset')}
          </Button>
        </div>
        {unusedTokens.length > 0 ? (
          <div className='flex flex-wrap gap-2'>
            {unusedTokens.map((token) => (
              <DraggableToken
                disabled={locked}
                key={token}
                onSelect={() => setSelected((current) => (current === token ? null : token))}
                selected={selected === token}
                token={token}
              />
            ))}
          </div>
        ) : (
          <p className='text-xs text-muted-foreground'>{t('emptyBank')}</p>
        )}
      </div>

      <DndContext
        onDragCancel={() => setActiveToken(null)}
        onDragEnd={handleDragEnd}
        onDragStart={(event) => setActiveToken(String(event.active.id))}
        sensors={sensors}
      >
        <div className='space-y-3 text-[15px] leading-7'>
          {task.sentences.map((sentence) => (
            <p key={sentence.id}>
              {parseSentence(sentence.text).map((segment, segmentIndex) =>
                segment.type === 'text' ? (
                  <span key={`${sentence.id}-text-${segmentIndex}`}>{segment.value}</span>
                ) : (
                  <RuleBlank
                    blankId={segment.id}
                    disabled={locked}
                    key={`${sentence.id}-${segment.id}`}
                    number={blankNumber.get(segment.id) ?? 1}
                    onPlace={(token) => place(segment.id, token)}
                    onRemove={() => remove(segment.id)}
                    value={answers[segment.id]}
                  />
                ),
              )}
            </p>
          ))}
        </div>

        <DragOverlay>
          {activeToken ? (
            <div className='rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-lg'>{activeToken}</div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <p aria-live='polite' className='sr-only'>
        {announcement}
      </p>
      {selected && !locked && (
        <p className='text-xs text-primary'>
          {t('selected', { word: selected })} · {t('clickHint')}
        </p>
      )}
    </div>
  );
}
