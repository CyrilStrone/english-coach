import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** The right-hand card on every setup page: what will be generated and the primary action. */
export function SummaryCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className='overflow-hidden'>
      <div className='surface-grid h-24 bg-gradient-to-br from-accent via-card to-card' />
      <CardHeader className='-mt-14'>
        <div className='mb-3 flex size-14 items-center justify-center rounded-2xl border bg-card shadow-sm'>
          <Icon className='size-6 text-primary' />
        </div>
        <CardTitle>{title}</CardTitle>
        <CardDescription className='leading-5'>{description}</CardDescription>
      </CardHeader>
      <CardContent className='space-y-5'>{children}</CardContent>
    </Card>
  );
}
