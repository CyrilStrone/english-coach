import { PageHeader } from '@local/components/page-header';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@local/components/ui/tabs';
import { taskScore } from '@local/features/packs/packs.grading';
import type { TestTask } from '@local/features/packs/packs.schema';
import { TaskSentence, TaskView } from '@local/features/packs/task-views';
import type { AnswerValue } from '@local/features/packs/task-views/types';
import { cn } from '@local/lib/utils';

import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  CheckCircle2,
  CircleDot,
  Code2,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  MessageSquareText,
  PenLine,
  RotateCcw,
  SearchX,
  Terminal,
  TextCursorInput,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const SAMPLES: TestTask[] = [
  {
    answer: 'a',
    explanation:
      'You (1) используется и для одного человека, и для группы — здесь мы обращаемся к одному учителю. They и We — для нескольких лиц, а с He нужна форма is, поэтому варианты 2, 3 и 4 неверны.',
    id: 'demo-single',
    options: [
      { id: 'a', text: 'You' },
      { id: 'b', text: 'They' },
      { id: 'c', text: 'We' },
      { id: 'd', text: 'He' },
    ],
    prompt: 'Choose the correct pronoun.',
    sentence: 'Mrs Brown, ___ are a very good teacher!',
    type: 'single-choice',
  },
  {
    answers: ['a', 'b', 'e'],
    explanation: 'Наречия частоты стоят перед смысловым глаголом и после am/is/are.',
    id: 'demo-multiple',
    options: [
      { id: 'a', text: 'I am always tired in the evening.' },
      { id: 'b', text: 'She never eats meat.' },
      { id: 'c', text: 'They go often to the cinema.' },
      { id: 'd', text: 'He late is usually.' },
      { id: 'e', text: 'We are sometimes busy.' },
    ],
    prompt: 'Выбери все грамматически верные предложения.',
    type: 'multiple-choice',
  },
  {
    accepted: ["He doesn't drive to work.", 'He does not drive to work.'],
    explanation: 'Отрицание: do/does not + базовая форма.',
    id: 'demo-short',
    prompt: 'Сделай предложение отрицательным.',
    sentence: 'He drives to work.',
    type: 'short-answer',
  },
  {
    blanks: [
      { answer: 'work', id: 'b1', options: ['work', 'works'] },
      { answer: 'works', id: 'b2', options: ['work', 'works'] },
    ],
    explanation: 'I → work, my brother → works.',
    id: 'demo-cloze',
    prompt: 'Вставь правильную форму глагола work.',
    text: 'I {{b1}} in an office, but my brother {{b2}} from home.',
    type: 'cloze',
  },
  {
    explanation: 'She + goes: в третьем лице нужна форма с -s.',
    id: 'demo-spot',
    prompt: 'Найди фрагмент с ошибкой.',
    segments: [
      { error: false, id: 's1', text: 'She' },
      { error: true, id: 's2', text: 'go' },
      { error: false, id: 's3', text: 'to work' },
      { error: false, id: 's4', text: 'every day.' },
    ],
    type: 'spot-error',
  },
  {
    accepted: ['She usually gets up at seven.'],
    explanation: 'Наречие частоты usually стоит перед смысловым глаголом.',
    id: 'demo-word-order',
    prompt: 'Put the words in the correct order.',
    type: 'word-order',
    words: ['usually', 'she', 'at seven', 'gets up'],
  },
  {
    id: 'demo-open',
    minWords: 20,
    prompt: 'Объясни разницу между Present Simple и Present Continuous.',
    rubric:
      'Упомянуты привычки и факты для Present Simple, действия сейчас для Present Continuous, приведён хотя бы один пример.',
    type: 'open-response',
  },
  {
    accepted: ['console.log(items.length)'],
    explanation: 'Длина массива — items.length.',
    id: 'demo-code-line',
    language: 'javascript',
    prompt: 'Выведи количество элементов в списке items.',
    snippet: 'const items = [1, 2, 3];',
    type: 'code-line',
  },
  {
    accepted: ['function double(x) {\n  return x * 2;\n}'],
    explanation: 'Функция принимает число и возвращает его удвоенное значение.',
    id: 'demo-code-block',
    language: 'javascript',
    prompt: 'Напиши функцию double, которая удваивает число.',
    type: 'code-block',
  },
];

const TYPE_ICONS: Record<TestTask['type'], LucideIcon> = {
  'single-choice': CircleDot,
  'multiple-choice': ListChecks,
  'short-answer': PenLine,
  cloze: TextCursorInput,
  'spot-error': SearchX,
  'word-order': ListOrdered,
  'open-response': MessageSquareText,
  'code-line': Terminal,
  'code-block': Code2,
};

function SampleCard({ large, number, task }: { large: boolean; number: number; task: TestTask }) {
  const { t } = useTranslation('translation', { keyPrefix: 'taskTypesPage' });
  const [answer, setAnswer] = useState<AnswerValue | undefined>(undefined);
  const [checked, setChecked] = useState(false);

  const isOpen = task.type === 'open-response';
  const score = isOpen ? null : taskScore(task, answer ?? '');

  const reset = () => {
    setAnswer(undefined);
    setChecked(false);
  };

  return (
    <>
      <Card className={cn('relative overflow-hidden', large && 'shadow-sm')}>
        <div aria-hidden className='surface-grid pointer-events-none absolute inset-0 opacity-40' />
        <CardHeader className='relative'>
          <CardTitle className={cn('text-base leading-7', large && 'text-lg')}>
            {large ? task.prompt : `${number}. ${task.prompt}`}
          </CardTitle>
        </CardHeader>
        <CardContent className='relative space-y-3'>
          <TaskSentence large={large} task={task} />
          <TaskView
            answer={answer}
            disabled={checked}
            large={large}
            onChange={setAnswer}
            shortcuts={false}
            showResult={checked}
            task={task}
          />

          {checked && task.type !== 'open-response' && (
            <div
              className={cn(
                'rounded-xl border p-3 text-sm',
                (score ?? 0) >= 60 ? 'border-success/30 bg-success/5' : 'border-destructive/30 bg-destructive/5',
              )}
            >
              <div className='flex items-center gap-2'>
                {(score ?? 0) >= 60 ? (
                  <CheckCircle2 className='size-4 shrink-0 text-success' />
                ) : (
                  <XCircle className='size-4 shrink-0 text-destructive' />
                )}
                <p className='font-medium'>{(score ?? 0) >= 60 ? t('correct') : t('incorrect')}</p>
              </div>
              <p className='mt-1 text-muted-foreground'>{t('score', { value: score ?? 0 })}</p>
              {task.explanation && <p className='mt-1 text-muted-foreground'>{task.explanation}</p>}
            </div>
          )}
        </CardContent>
      </Card>

      <div className='flex flex-wrap gap-2'>
        <Button disabled={checked} onClick={() => setChecked(true)} type='button'>
          {t('check')}
        </Button>
        <Button onClick={reset} type='button' variant='outline'>
          <RotateCcw />
          {t('reset')}
        </Button>
      </div>
    </>
  );
}

export function PageTaskTypes() {
  const { t } = useTranslation('translation', { keyPrefix: 'taskTypesPage' });
  const { t: tTypes } = useTranslation('translation', { keyPrefix: 'catalog' });
  const [mode, setMode] = useState<'test' | 'cards' | 'theory-review'>('test');
  const large = mode !== 'test';

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link to='/settings'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader description={t('subtitle')} title={t('title')} />

      <p className='rounded-xl border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground'>{t('demoNote')}</p>

      <Tabs onValueChange={(value) => setMode(value as 'test' | 'cards' | 'theory-review')} value={mode}>
        <TabsList className='grid w-full grid-cols-3'>
          <TabsTrigger value='test'>{tTypes('modes.test')}</TabsTrigger>
          <TabsTrigger value='cards'>{tTypes('modes.cards')}</TabsTrigger>
          <TabsTrigger value='theory-review'>{tTypes('modes.theory-review')}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className='space-y-8'>
        {SAMPLES.map((task, index) => {
          const Icon = TYPE_ICONS[task.type];

          return (
            <section className='space-y-3' key={task.id}>
              <div className='flex items-center gap-2.5'>
                <div className='flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
                  <Icon className='size-4' />
                </div>
                <h2 className='min-w-0 text-base font-semibold'>{tTypes(`taskTypes.${task.type}`)}</h2>
              </div>

              <SampleCard large={large} number={index + 1} task={task} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
