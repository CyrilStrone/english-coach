import type { AiErrorCode } from '@local/features/ai/ai.errors';
import { cn } from '@local/lib/utils';

import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function AiErrorNotice({
  code,
  detail,
  title,
  actions,
  className,
}: {
  code: AiErrorCode;
  detail?: string;
  title?: string;
  actions?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'ai.errors' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });

  return (
    <div
      className={cn('rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive', className)}
      role='alert'
    >
      <p className='flex items-center gap-2 font-medium'>
        <CircleAlert className='size-4 shrink-0' />
        {title ?? tCommon('aiError')}
      </p>
      <p className='mt-1 text-xs'>{t(code)}</p>
      {detail && <p className='mt-1 line-clamp-3 font-mono text-[11px] opacity-75'>{detail}</p>}
      {actions && <div className='mt-2 flex flex-wrap gap-2'>{actions}</div>}
    </div>
  );
}
