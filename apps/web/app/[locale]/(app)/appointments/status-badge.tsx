import { useTranslations } from 'next-intl';

import { StatusChip } from '@/components/ui/status-chip';
import type { AppointmentStatus } from '@/lib/api/appointments';

/** Where an appointment stands: a shape, a word and the colour of what it means. */
export function StatusBadge({ status }: { status: AppointmentStatus }): JSX.Element {
  const t = useTranslations('appointments');
  return (
    <StatusChip domain="appointment" value={status}>
      {t(`statuses.${status}`)}
    </StatusChip>
  );
}
