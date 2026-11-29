import { TabsList, TabsTrigger } from '@local/components/ui/tabs';
import type { TestType } from '@local/features/tests/test-types';
import { cn } from '@local/lib/utils';

import { BookOpenCheck, Brain, Layers, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const FORMATS: { id: TestType; icon: LucideIcon }[] = [
  { id: 'test', icon: BookOpenCheck },
  { id: 'cards', icon: Layers },
  { id: 'theory', icon: Brain },
];

/** One picker for the three practice formats. Every card shares the same height and anatomy. */
export function TestFormatPicker({ value, locked }: { value: TestType; locked: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'tests' });

  return (
    <section aria-labelledby='test-format' className='space-y-3'>
      <h2 className='text-xs font-medium tracking-wide text-muted-foreground uppercase' id='test-format'>
        {t('format')}
      </h2>
      <TabsList className='grid h-auto w-full grid-cols-2 items-stretch gap-3 rounded-none bg-transparent p-0 sm:grid-cols-3 sm:gap-4'>
        {FORMATS.map(({ id, icon: Icon }) => (
          <TabsTrigger
            className={cn(
              'group flex h-full min-w-0 flex-col items-start justify-start gap-2 rounded-2xl border border-border bg-card p-3 text-left whitespace-normal shadow-none transition-[border-color,background-color,box-shadow] outline-none disabled:opacity-50 sm:flex-row sm:items-center sm:gap-3 sm:p-4',
              'hover:border-primary/30 hover:bg-accent/20',
              'data-[state=active]:border-primary/50 data-[state=active]:bg-accent/40 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-primary/10',
              id === 'theory' && 'col-span-2 max-sm:flex-row max-sm:items-center sm:col-span-1',
            )}
            disabled={locked && id !== value}
            key={id}
            value={id}
          >
            <span className='flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground sm:size-10 group-data-[state=active]:border-primary/30 group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground'>
              <Icon className='size-5' />
            </span>
            <span className='min-w-0'>
              <span className='block text-sm font-semibold'>{t(`types.${id}.label`)}</span>
              <span className='mt-0.5 block text-xs leading-5 text-muted-foreground'>{t(`types.${id}.hint`)}</span>
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      {locked && <p className='text-xs leading-5 text-muted-foreground'>{t('formatLocked')}</p>}
    </section>
  );
}
