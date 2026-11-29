import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { parseSentence } from '@local/features/tests/cloze';
import type { ClozeExercise } from '@local/features/tests/test.schema';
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

function DraggableOption({
  word,
  selected,
  disabled,
  onSelect,
}: {
  word: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: word,
    disabled,
  });

  return (
    <button
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-xs transition-[background-color,border-color,box-shadow,transform] hover:border-primary/40 hover:bg-accent/50',
        selected && 'border-primary bg-accent text-accent-foreground ring-2 ring-primary/15',
        isDragging && 'opacity-40',
      )}
      onClick={onSelect}
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      type='button'
      {...listeners}
      {...attributes}
      aria-pressed={selected}
    >
      <GripVertical className='size-3.5 text-muted-foreground' />
      {word}
    </button>
  );
}

function BlankSlot({
  blankId,
  number,
  value,
  onRemove,
  onPlace,
}: {
  blankId: string;
  number: number;
  value?: string;
  onRemove: () => void;
  onPlace: (word: string) => void;
}) {
  const { setNodeRef, isOver: dropOver } = useDroppable({ id: blankId });
  const { t } = useTranslation('translation', { keyPrefix: 'test.cloze' });

  return (
    <button
      aria-label={`${t('blank', { number })}: ${value ?? t('empty')}`}
      className={cn(
        'mx-1 inline-flex min-h-8 min-w-24 max-w-full items-center justify-center gap-1 rounded-lg border border-dashed px-2.5 py-0.5 align-middle text-sm font-medium leading-none transition-colors',
        value
          ? 'border-primary/40 bg-accent/60 text-accent-foreground'
          : 'border-muted-foreground/40 bg-muted/30 text-muted-foreground hover:border-primary/50 hover:bg-accent/30',
        dropOver && 'border-primary bg-primary/10 ring-2 ring-primary/20',
      )}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const word = event.dataTransfer.getData('text/plain');
        if (word) onPlace(word);
      }}
      onClick={onRemove}
      ref={setNodeRef}
      type='button'
    >
      {value ? (
        <>
          <span className='truncate'>{value}</span>
          <X className='size-3 shrink-0 text-muted-foreground' />
        </>
      ) : (
        <span className='text-xs'>···</span>
      )}
    </button>
  );
}

export function ClozeExerciseCard({
  exercise,
  index,
  answers,
  onChange,
  onReset,
}: {
  exercise: ClozeExercise;
  index: number;
  answers: Record<string, string>;
  onChange: (blankId: string, value: string | null) => void;
  onReset: () => void;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'test.cloze' });
  const [selected, setSelected] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [activeWord, setActiveWord] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const usedValues = new Set(exercise.blanks.map((blank) => answers[blank.id]).filter(Boolean));
  const unusedOptions = exercise.options.filter((option) => !usedValues.has(option));

  const place = (blankId: string, word: string) => {
    if (!exercise.options.includes(word)) return;
    onChange(blankId, word);
    setSelected(null);
    setAnnouncement(t('placed', { word }));
  };

  const remove = (blankId: string) => {
    const current = answers[blankId];

    if (selected) {
      place(blankId, selected);
      return;
    }

    if (!current) return;
    onChange(blankId, null);
    setAnnouncement(t('removed'));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveWord(null);
    const overId = event.over?.id;
    const word = event.active.id;
    if (typeof overId === 'string' && typeof word === 'string') {
      place(overId, word);
    }
  };

  const blankNumber = new Map(exercise.blanks.map((blank, blankIndex) => [blank.id, blankIndex + 1]));

  return (
    <div className='rounded-2xl border bg-card p-5 shadow-sm'>
      <div className='flex flex-wrap items-start justify-between gap-x-3 gap-y-2'>
        <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
          <Badge variant='outline'>{t('exercise', { number: index + 1 })}</Badge>
          <span className='text-xs whitespace-nowrap text-muted-foreground'>
            {t('summary', { gaps: exercise.blanks.length, options: exercise.options.length })}
          </span>
        </div>
        <Button
          className='ml-auto shrink-0'
          disabled={exercise.blanks.every((blank) => !answers[blank.id])}
          onClick={() => {
            onReset();
            setSelected(null);
            setAnnouncement('');
          }}
          size='sm'
          variant='ghost'
        >
          <RotateCcw />
          {t('reset')}
        </Button>
      </div>

      <div className='mt-4 rounded-xl border border-dashed bg-muted/25 p-3'>
        <p className='mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase'>{t('bank')}</p>
        {unusedOptions.length > 0 ? (
          <div className='flex flex-wrap gap-2'>
            {unusedOptions.map((option) => (
              <DraggableOption
                key={option}
                onSelect={() => setSelected((current) => (current === option ? null : option))}
                selected={selected === option}
                word={option}
              />
            ))}
          </div>
        ) : (
          <p className='text-xs text-muted-foreground'>{t('emptyBank')}</p>
        )}
      </div>

      <DndContext
        onDragCancel={() => setActiveWord(null)}
        onDragEnd={handleDragEnd}
        onDragStart={(event) => setActiveWord(String(event.active.id))}
        sensors={sensors}
      >
        <div className='prose-test mt-5 space-y-4'>
          {exercise.sentences.map((sentence) => (
            <p key={sentence.id} className='whitespace-pre-wrap'>
              {parseSentence(sentence.text).map((segment, segmentIndex) =>
                segment.type === 'text' ? (
                  <span key={`${sentence.id}-text-${segmentIndex}`}>{segment.value}</span>
                ) : (
                  <BlankSlot
                    blankId={segment.id}
                    key={`${sentence.id}-${segment.id}`}
                    number={blankNumber.get(segment.id) ?? 1}
                    onPlace={(word) => place(segment.id, word)}
                    onRemove={() => remove(segment.id)}
                    value={answers[segment.id]}
                  />
                ),
              )}
            </p>
          ))}
        </div>

        <DragOverlay>
          {activeWord ? (
            <div className='rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-lg'>{activeWord}</div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <p aria-live='polite' className='sr-only'>
        {announcement}
      </p>
      {selected && (
        <p className='mt-3 text-xs text-primary'>
          {t('selected', { word: selected })} · {t('clickHint')}
        </p>
      )}
    </div>
  );
}
