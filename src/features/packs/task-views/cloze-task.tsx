import { Popover, PopoverContent, PopoverTrigger } from '@local/components/ui/popover';
import { cn } from '@local/lib/utils';

import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { ChevronDown, GripVertical, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type ClozeBankWord, clozeBankOptions, placeClozeWord } from './cloze-mode';
import type { BaseTaskViewProps, ClozeTask } from './types';

type Values = Record<string, string>;

function readValues(answer: BaseTaskViewProps['answer']): Values {
  return answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {};
}

function sameWord(given: string | undefined, expected: string) {
  return (given ?? '').trim().toLowerCase().replace(/\s+/g, ' ') === expected.trim().toLowerCase().replace(/\s+/g, ' ');
}

function DraggableWord({
  disabled,
  onSelect,
  selected,
  word,
}: {
  disabled: boolean;
  onSelect: () => void;
  selected: boolean;
  word: ClozeBankWord;
}) {
  const { attributes, isDragging, listeners, setNodeRef } = useDraggable({
    disabled,
    id: word.id,
  });

  return (
    <button
      {...listeners}
      {...attributes}
      aria-pressed={selected}
      className={cn(
        'inline-flex touch-none items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-xs transition-[background-color,border-color,box-shadow,transform] select-none hover:border-primary/40 hover:bg-accent/50',
        selected && 'border-primary bg-accent text-accent-foreground ring-2 ring-primary/15',
        isDragging && 'opacity-40',
        disabled && 'cursor-default opacity-50',
      )}
      onClick={() => {
        if (!disabled) onSelect();
      }}
      ref={setNodeRef}
      type='button'
    >
      <GripVertical className='size-3.5 text-muted-foreground' />
      {word.word}
    </button>
  );
}

function BlankButton({
  correct,
  disabled,
  dropOver,
  large,
  number,
  onClick,
  setNodeRef,
  showResult,
  value,
}: {
  correct: boolean;
  disabled: boolean;
  dropOver: boolean;
  large?: boolean;
  number: number;
  onClick: () => void;
  setNodeRef: (node: HTMLElement | null) => void;
  showResult: boolean;
  value?: string;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'test.cloze' });

  return (
    <button
      aria-label={`${t('blank', { number })}: ${value ?? t('empty')}`}
      className={cn(
        'mx-1 inline-flex max-w-full items-center justify-center gap-1 rounded-lg border border-dashed px-2.5 py-1 align-middle font-medium transition-colors',
        large ? 'min-h-10 min-w-28 text-xl' : 'min-h-8 min-w-24 text-sm',
        value
          ? 'border-primary/40 bg-accent/60 text-accent-foreground'
          : 'border-muted-foreground/40 bg-muted/30 text-muted-foreground hover:border-primary/50 hover:bg-accent/30',
        dropOver && 'border-primary bg-primary/10 ring-2 ring-primary/20',
        showResult && correct && 'border-success/50 bg-success/10 text-success',
        showResult && !correct && 'border-destructive/50 bg-destructive/10 text-destructive',
        disabled && 'cursor-default',
      )}
      disabled={disabled}
      onClick={onClick}
      ref={setNodeRef}
      type='button'
    >
      {value ? (
        <>
          <span className='truncate'>{value}</span>
          {!disabled && <X className='size-3 shrink-0 text-muted-foreground' />}
        </>
      ) : (
        <span className={large ? 'text-base' : 'text-xs'}>···</span>
      )}
    </button>
  );
}

function BlankPicker({
  blank,
  correct,
  disabled,
  large,
  number,
  onClear,
  onSelect,
  showResult,
  value,
}: {
  blank: ClozeTask['blanks'][number];
  correct: boolean;
  disabled: boolean;
  large?: boolean;
  number: number;
  onClear: () => void;
  onSelect: (word: string) => void;
  showResult: boolean;
  value?: string;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'test.cloze' });
  const [open, setOpen] = useState(false);

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-label={`${t('blank', { number })}: ${value ?? t('empty')}`}
          className={cn(
            'mx-1 inline-flex max-w-full items-center justify-center gap-1 rounded-lg border border-dashed px-2.5 py-1 align-middle font-medium transition-colors',
            large ? 'min-h-10 min-w-28 text-xl' : 'min-h-8 min-w-24 text-sm',
            value
              ? 'border-primary/40 bg-accent/60 text-accent-foreground'
              : 'border-muted-foreground/40 bg-muted/30 text-muted-foreground hover:border-primary/50 hover:bg-accent/30',
            showResult && correct && 'border-success/50 bg-success/10 text-success',
            showResult && !correct && 'border-destructive/50 bg-destructive/10 text-destructive',
            disabled && 'cursor-default',
          )}
          disabled={disabled}
          type='button'
        >
          {value ? (
            <>
              <span className='truncate'>{value}</span>
              {!disabled && <ChevronDown className='size-3 shrink-0 text-muted-foreground' />}
            </>
          ) : (
            <span className={large ? 'text-base' : 'text-xs'}>···</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className='w-48 p-1'>
        <div className='space-y-1'>
          {blank.options.map((option) => (
            <button
              className={cn(
                'flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent',
                value === option && 'bg-accent font-medium',
              )}
              key={option}
              onClick={() => {
                onSelect(option);
                setOpen(false);
              }}
              type='button'
            >
              {option}
            </button>
          ))}
          {value && (
            <button
              className='flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-accent'
              onClick={() => {
                onClear();
                setOpen(false);
              }}
              type='button'
            >
              <X className='size-3.5' />
              {t('remove')}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function ClozeTaskView({
  answer,
  disabled,
  large,
  onChange,
  showResult,
  task,
}: BaseTaskViewProps & { task: ClozeTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'test.cloze' });
  const values = readValues(answer);
  const bank = clozeBankOptions(task);
  const [activeWord, setActiveWord] = useState<ClozeBankWord | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [selectedWord, setSelectedWord] = useState<ClozeBankWord | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short press-and-hold starts a drag on touch; a tap stays a tap.
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );
  const blankById = new Map(task.blanks.map((blank) => [blank.id, blank]));
  const blankNumber = new Map(task.blanks.map((blank, index) => [blank.id, index + 1]));
  const usedCounts = new Map<string, number>();
  for (const value of Object.values(values)) usedCounts.set(value, (usedCounts.get(value) ?? 0) + 1);
  const remainingCopies = new Map(usedCounts);
  const unusedWords =
    bank?.filter((entry) => {
      const remaining = remainingCopies.get(entry.word) ?? 0;
      if (remaining === 0) return true;
      remainingCopies.set(entry.word, remaining - 1);
      return false;
    }) ?? [];

  const copiesOf = (word: string) => (bank ? bank.filter((entry) => entry.word === word).length : null);

  const place = (blankId: string, word: string) => {
    const blank = blankById.get(blankId);
    if (!blank || disabled || !blank.options.includes(word)) return;

    onChange(placeClozeWord(values, blankId, word, copiesOf(word)));
    setSelectedWord(null);
    setAnnouncement(t('placed', { word }));
  };

  const remove = (blankId: string) => {
    if (disabled) return;

    if (selectedWord) {
      place(blankId, selectedWord.word);
      return;
    }

    if (!values[blankId]) return;

    const next = { ...values };
    delete next[blankId];
    onChange(next);
    setAnnouncement(t('removed'));
  };

  const bankWord = (id: unknown) => bank?.find((entry) => entry.id === id) ?? null;

  const onDragEnd = (event: DragEndEvent) => {
    setActiveWord(null);
    const overId = event.over?.id;
    const word = bankWord(event.active.id);
    if (typeof overId === 'string' && word) {
      place(overId, word.word);
    }
  };

  const renderBlank = (blankId: string) => {
    const blank = blankById.get(blankId);
    if (!blank) return null;

    const value = values[blankId];
    const correct = sameWord(value, blank.answer);
    const number = blankNumber.get(blankId) ?? 1;

    if (bank) {
      return (
        <DroppableBlank
          blankId={blankId}
          correct={correct}
          disabled={disabled}
          key={blankId}
          large={large}
          number={number}
          onClick={() => remove(blankId)}
          showResult={showResult}
          value={value}
        />
      );
    }

    return (
      <BlankPicker
        blank={blank}
        correct={correct}
        disabled={disabled}
        key={blankId}
        large={large}
        number={number}
        onClear={() => remove(blankId)}
        onSelect={(word) => place(blankId, word)}
        showResult={showResult}
        value={value}
      />
    );
  };

  return (
    <div className='space-y-4'>
      <p className='text-xs leading-5 text-muted-foreground'>{bank ? t('hint') : t('pickHint')}</p>

      <DndContext
        onDragCancel={() => setActiveWord(null)}
        onDragEnd={onDragEnd}
        onDragStart={(event) => setActiveWord(bankWord(event.active.id))}
        sensors={sensors}
      >
        {bank && (
          <div className='rounded-xl border border-dashed bg-muted/25 p-3'>
            <p className='mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase'>{t('bank')}</p>
            {unusedWords.length > 0 ? (
              <div className='flex flex-wrap gap-2'>
                {unusedWords.map((word) => (
                  <DraggableWord
                    disabled={disabled}
                    key={word.id}
                    onSelect={() => setSelectedWord((current) => (current?.id === word.id ? null : word))}
                    selected={selectedWord?.id === word.id}
                    word={word}
                  />
                ))}
              </div>
            ) : (
              <p className='text-xs text-muted-foreground'>{t('emptyBank')}</p>
            )}
          </div>
        )}

        <div
          className={cn(
            'whitespace-pre-wrap',
            large ? 'font-serif text-2xl leading-relaxed sm:text-3xl' : 'text-base leading-8',
          )}
        >
          {task.text.split(/(\{\{[^}]+\}\})/).map((part, index) => {
            const match = part.match(/^\{\{([^}]+)\}\}$/);
            if (!match) return <span key={index}>{part}</span>;
            return renderBlank(match[1]);
          })}
        </div>

        <DragOverlay>
          {activeWord ? (
            <div className='pointer-events-none inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium shadow-lg'>
              <GripVertical className='size-3.5 text-muted-foreground' />
              {activeWord.word}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <p aria-live='polite' className='sr-only'>
        {announcement}
      </p>
      {selectedWord && (
        <p className='text-xs text-primary'>
          {t('selected', { word: selectedWord.word })} · {t('clickHint')}
        </p>
      )}
    </div>
  );
}

function DroppableBlank({
  blankId,
  correct,
  disabled,
  large,
  number,
  onClick,
  showResult,
  value,
}: {
  blankId: string;
  correct: boolean;
  disabled: boolean;
  large?: boolean;
  number: number;
  onClick: () => void;
  showResult: boolean;
  value?: string;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: blankId });

  return (
    <BlankButton
      correct={correct}
      disabled={disabled}
      dropOver={isOver}
      large={large}
      number={number}
      onClick={onClick}
      setNodeRef={setNodeRef}
      showResult={showResult}
      value={value}
    />
  );
}
