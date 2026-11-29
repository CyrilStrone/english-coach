import { Badge } from '@local/components/ui/badge';
import type { ActivityStatus } from '@local/features/activity/activity.status';

import { useTranslation } from 'react-i18next';

const STATUS_VARIANT: Record<ActivityStatus, 'outline' | 'warning' | 'success'> = {
  not_started: 'outline',
  in_progress: 'warning',
  completed: 'success',
};

export function ActivityStatusBadge({ status, className }: { status: ActivityStatus; className?: string }) {
  const { t } = useTranslation('translation', { keyPrefix: 'status' });

  return (
    <Badge className={className} variant={STATUS_VARIANT[status]}>
      {t(status)}
    </Badge>
  );
}
