import { cn } from '@local/lib/utils';

import * as CollapsiblePrimitive from '@radix-ui/react-collapsible';
import type * as React from 'react';

function Collapsible({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot='collapsible' {...props} />;
}

function CollapsibleTrigger({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.Trigger>) {
  return <CollapsiblePrimitive.Trigger data-slot='collapsible-trigger' {...props} />;
}

function CollapsibleContent({ className, ...props }: React.ComponentProps<typeof CollapsiblePrimitive.Content>) {
  return (
    <CollapsiblePrimitive.Content
      className={cn('overflow-hidden', className)}
      data-slot='collapsible-content'
      {...props}
    />
  );
}

export { Collapsible, CollapsibleContent, CollapsibleTrigger };
