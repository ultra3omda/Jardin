import { useTranslation } from 'react-i18next';

import { StatusChip } from '@klasso/ui-mobile';
import type { AppointmentStatus } from '@/lib/api/appointments';

/**
 * Where an appointment stands: a shape, a word and a colour, from the one table of the design
 * system (`STATUS_ROLE.appointment`). It is said aloud once somebody has answered.
 */
export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { t } = useTranslation();
  return (
    <StatusChip
      domain="appointment"
      value={status}
      label={t(`appointments.statuses.${status}`)}
      accessibilityLiveRegion="polite"
    />
  );
}
