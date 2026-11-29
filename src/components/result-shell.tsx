import { PageHeader } from '@local/components/page-header';
import { ScoreRing } from '@local/components/score-ring';
import { Card, CardContent } from '@local/components/ui/card';

import type { ReactNode } from 'react';

/**
 * The layout shared by every result screen: score and meta on the left,
 * details on the right, actions in the page header.
 */
export function ResultShell({
  eyebrow,
  title,
  description,
  actions,
  scoreLabel,
  score,
  stats,
  meta,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  scoreLabel: string;
  score: number;
  stats?: ReactNode;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <div className='space-y-8'>
      <PageHeader actions={actions} description={description} eyebrow={eyebrow} title={title} />
      <div className='grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]'>
        <Card>
          <CardContent className='flex flex-col items-start gap-5 text-left'>
            <ScoreRing label={scoreLabel} size={156} strokeWidth={12} value={score} />
            {stats}
            {meta && <p className='text-[11px] leading-4 text-muted-foreground'>{meta}</p>}
          </CardContent>
        </Card>
        <div className='min-w-0 space-y-6'>{children}</div>
      </div>
    </div>
  );
}
