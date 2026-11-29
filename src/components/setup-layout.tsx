import type { ReactNode } from 'react';

/** Setup pages share one grid: content on the left, a sticky summary with the primary action on the right. */
export function SetupLayout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <div className='grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
      <div className='min-w-0 space-y-6'>{children}</div>
      <div className='space-y-6 lg:sticky lg:top-8 lg:self-start'>{aside}</div>
    </div>
  );
}
