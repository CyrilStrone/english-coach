import { Button } from '@local/components/ui/button';

import { Minus, Plus } from 'lucide-react';

export function NumberStepper({
  value,
  min,
  max,
  label,
  decreaseLabel,
  increaseLabel,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className='flex h-10 items-center justify-between rounded-lg border border-input bg-card px-1 shadow-xs'>
      <Button
        aria-label={`${label}: ${decreaseLabel}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        size='icon-sm'
        type='button'
        variant='ghost'
      >
        <Minus />
      </Button>
      <span aria-live='polite' className='min-w-8 text-center text-sm font-semibold tabular-nums'>
        {value}
      </span>
      <Button
        aria-label={`${label}: ${increaseLabel}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        size='icon-sm'
        type='button'
        variant='ghost'
      >
        <Plus />
      </Button>
    </div>
  );
}
