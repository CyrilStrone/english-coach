import { Progress } from '@local/components/ui/progress';

/** Sticky progress line shared by every run: written tests, card decks and theory drills. */
export function RunProgress({ label, value }: { label: string; value: number }) {
  return (
    <div className='full-bleed-content sticky top-16 z-10 border-y bg-background/90 py-3 backdrop-blur lg:top-0'>
      <div className='mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8'>
        <div className='flex items-center justify-between gap-4 text-xs'>
          <span className='font-medium'>{label}</span>
          <span className='text-muted-foreground'>{value}%</span>
        </div>
        <Progress className='mt-2 h-1.5' value={value} />
      </div>
    </div>
  );
}
