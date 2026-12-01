import { cn } from '@local/lib/utils';

import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { BaseTaskViewProps, WordOrderTask } from './types';

interface Token {
  id: string;
  word: string;
}

function BankWord({
  disabled,
  id,
  large,
  onSelect,
  word,
}: {
  disabled: boolean;
  id: string;
  large?: boolean;
  onSelect: () => void;
  word: string;
}) {
  const { attributes, isDragging, listeners, setNodeRef } = useDraggable({ disabled, id });

  return (
    <button
      {...listeners}
      {...attributes}
      className={cn(
        'inline-flex touch-none items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 font-medium whitespace-nowrap shadow-xs transition-colors select-none',
        large ? 'text-base' : 'text-sm',
        !disabled && 'hover:border-primary/40 hover:bg-accent/50',
        isDragging && 'opacity-40',
        disabled && 'cursor-default opacity-50',
      )}
      onClick={onSelect}
      ref={setNodeRef}
      type='button'
    >
      <GripVertical className='size-3.5 text-muted-foreground' />
      {word}
    </button>
  );
}

function SelectedWord({
  disabled,
  large,
  onRemove,
  token,
}: {
  disabled: boolean;
  large?: boolean;
  onRemove: () => void;
  token: Token;
}) {
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    disabled,
    id: token.id,
  });

  return (
    <button
      {...listeners}
      {...attributes}
      className={cn(
        'touch-none rounded-lg border border-primary/40 bg-accent/60 px-3 py-1.5 font-medium whitespace-nowrap text-accent-foreground select-none',
        large ? 'text-base' : 'text-sm',
        isDragging && 'opacity-40',
        disabled && 'cursor-default',
      )}
      data-token-id={token.id}
      onClick={onRemove}
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      type='button'
    >
      {token.word}
    </button>
  );
}

function AnswerArea({
  children,
  empty,
  emptyLabel,
  large,
}: {
  children: ReactNode;
  empty: boolean;
  emptyLabel: string;
  large?: boolean;
}) {
  const { setNodeRef } = useDroppable({ id: 'answer' });

  return (
    <div
      className={cn(
        'flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-dashed bg-muted/20 p-2 transition-colors',
        large && 'min-h-14',
      )}
      data-word-order-area
      ref={setNodeRef}
    >
      {empty ? <span className='px-2 text-xs text-muted-foreground'>{emptyLabel}</span> : children}
    </div>
  );
}

export function WordOrderTaskView({
  answer,
  disabled,
  large,
  onChange,
  task,
}: BaseTaskViewProps & { task: WordOrderTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'packTest' });
  const idRef = useRef(0);
  const layoutRef = useRef<{ area: DOMRect; rects: DOMRect[] } | null>(null);
  const [tokens, setTokens] = useState<Token[]>(() =>
    (Array.isArray(answer) ? answer : []).map((word) => ({ id: `token-${idRef.current++}`, word })),
  );
  const [activeWord, setActiveWord] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ index: number; word: string } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  useEffect(() => {
    const words = Array.isArray(answer) ? answer : [];
    setTokens((current) => {
      if (current.length === words.length && current.every((token, index) => token.word === words[index])) {
        return current;
      }
      return words.map((word) => ({ id: `token-${idRef.current++}`, word }));
    });
  }, [answer]);

  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const hadPreviewRef = useRef(false);

  useLayoutEffect(() => {
    const area = document.querySelector('[data-word-order-area]');
    if (!area) return;

    const next = new Map<string, DOMRect>();
    const animate = preview !== null || hadPreviewRef.current;
    hadPreviewRef.current = preview !== null;

    for (const node of area.querySelectorAll<HTMLElement>('[data-token-id]')) {
      const id = node.dataset.tokenId;
      if (!id) continue;

      const rect = node.getBoundingClientRect();
      next.set(id, rect);
      if (!animate) continue;

      const previous = prevRectsRef.current.get(id);
      if (!previous) continue;

      const dx = previous.left - rect.left;
      const dy = previous.top - rect.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      node.style.transition = 'none';
      node.style.translate = `${dx}px ${dy}px`;
      window.requestAnimationFrame(() => {
        node.style.transition = 'translate 160ms ease';
        node.style.translate = '';
      });
    }

    prevRectsRef.current = next;
  });

  const remaining = tokens.map((token) => token.word);
  const bank: { id: string; word: string }[] = [];
  task.words.forEach((word, index) => {
    const usedIndex = remaining.indexOf(word);
    if (usedIndex >= 0) {
      remaining.splice(usedIndex, 1);
      return;
    }
    bank.push({ id: `word-${index}`, word });
  });
  const bankById = new Map(bank.map((item) => [item.id, item.word]));

  const commit = (next: Token[]) => {
    if (disabled) return;
    setTokens(next);
    onChange(next.map((token) => token.word));
  };

  const addWord = (word: string, index: number) => {
    const next = [...tokens];
    next.splice(index, 0, { id: `token-${idRef.current++}`, word });
    commit(next);
  };

  const preferTokens: CollisionDetection = (args) => {
    const collisions = pointerWithin(args);
    const tokenIds = new Set(tokens.map((token) => token.id));
    const tokenHits = collisions.filter((collision) => tokenIds.has(String(collision.id)));
    return tokenHits.length > 0 ? tokenHits : collisions;
  };

  const captureLayout = () => {
    const area = document.querySelector('[data-word-order-area]');
    if (!area) return;

    layoutRef.current = {
      area: area.getBoundingClientRect(),
      rects: [...area.querySelectorAll('[data-token-id]')].map((node) => node.getBoundingClientRect()),
    };
  };

  const updatePreview = (event: DragMoveEvent) => {
    const word = bankById.get(String(event.active.id));
    const layout = layoutRef.current;
    if (!word || !layout) return;

    const activator = event.activatorEvent as MouseEvent | TouchEvent;
    const point = 'touches' in activator ? activator.touches[0] : activator;
    if (!point) return;

    const x = point.clientX + event.delta.x;
    const y = point.clientY + event.delta.y;
    const { area, rects } = layout;
    if (x < area.left - 40 || x > area.right + 40 || y < area.top - 40 || y > area.bottom + 40) {
      setPreview(null);
      return;
    }

    let bestIndex = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    rects.forEach((rect, index) => {
      const dx = x - (rect.left + rect.width / 2);
      const dy = y - (rect.top + rect.height / 2);
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });

    const index = bestIndex < 0 ? 0 : bestIndex + (x > rects[bestIndex].left + rects[bestIndex].width / 2 ? 1 : 0);

    setPreview((current) => (current && current.index === index && current.word === word ? current : { index, word }));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const activeId = String(event.active.id);
    setActiveWord(null);

    const bankWord = bankById.get(activeId);
    if (bankWord) {
      if (preview) addWord(bankWord, preview.index);
      setPreview(null);
      layoutRef.current = null;
      return;
    }

    setPreview(null);
    layoutRef.current = null;

    const from = tokens.findIndex((token) => token.id === activeId);
    if (from < 0) return;

    const overId = event.over?.id === undefined ? null : String(event.over.id);
    if (!overId) return;

    const overIndex = overId === 'answer' ? tokens.length - 1 : tokens.findIndex((token) => token.id === overId);
    if (overIndex < 0 || overIndex === from) return;

    commit(arrayMove(tokens, from, overIndex));
  };

  const resetDrag = () => {
    setActiveWord(null);
    setPreview(null);
    layoutRef.current = null;
  };

  const previewIndex = preview?.index ?? 0;
  const renderToken = (token: Token) => (
    <SelectedWord
      disabled={disabled}
      key={token.id}
      large={large}
      onRemove={() => commit(tokens.filter((item) => item.id !== token.id))}
      token={token}
    />
  );

  return (
    <div className='space-y-3'>
      <p className='text-xs leading-5 text-muted-foreground'>{t('wordOrderHint')}</p>

      <DndContext
        collisionDetection={preferTokens}
        onDragCancel={resetDrag}
        onDragEnd={onDragEnd}
        onDragMove={updatePreview}
        onDragStart={(event) => {
          const activeId = String(event.active.id);
          setPreview(null);
          layoutRef.current = null;
          const word = bankById.get(activeId) ?? tokens.find((token) => token.id === activeId)?.word;
          setActiveWord(word ?? null);
          if (bankById.has(activeId)) captureLayout();
        }}
        sensors={sensors}
      >
        <AnswerArea empty={tokens.length === 0 && !preview} emptyLabel={t('wordOrderEmpty')} large={large}>
          <SortableContext items={tokens.map((token) => token.id)} strategy={horizontalListSortingStrategy}>
            {tokens.slice(0, previewIndex).map(renderToken)}
            {preview && (
              <div
                className={cn(
                  'rounded-lg border border-primary/40 bg-accent/60 px-3 py-1.5 font-medium whitespace-nowrap text-accent-foreground opacity-60',
                  large ? 'text-base' : 'text-sm',
                )}
                key='preview'
              >
                {preview.word}
              </div>
            )}
            {tokens.slice(previewIndex).map(renderToken)}
          </SortableContext>
        </AnswerArea>

        <div className='flex flex-wrap gap-2'>
          {bank.map((item) => (
            <BankWord
              disabled={disabled}
              id={item.id}
              key={item.id}
              large={large}
              onSelect={() => addWord(item.word, tokens.length)}
              word={item.word}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeWord ? (
            <div
              className={cn(
                'pointer-events-none inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 font-medium whitespace-nowrap shadow-lg',
                large ? 'text-base' : 'text-sm',
              )}
            >
              <GripVertical className='size-3.5 text-muted-foreground' />
              {activeWord}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
