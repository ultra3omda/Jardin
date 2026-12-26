import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { colors, radius, statusColors } from '@klasso/ui-mobile';
import type { AppointmentStatus } from '@/lib/api/appointments';

const TINTS: Record<AppointmentStatus, string> = {
  REQUESTED: statusColors.info.bg,
  CONFIRMED: statusColors.positive.bg,
  CANCELLED: statusColors.neutral.bg,
  COMPLETED: statusColors.neutral.bg,
  NO_SHOW: statusColors.caution.bg,
};

/** Where an appointment stands: the word says it, the tint only helps to find it. */
export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { t } = useTranslation();
  return (
    <Text
      // Says what became of it once somebody has answered.
      accessibilityLiveRegion="polite"
      style={{
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: radius.sm,
        overflow: 'hidden',
        fontSize: 12,
        fontWeight: '600',
        color: colors.ink[900],
        backgroundColor: TINTS[status],
      }}
    >
      {t(`appointments.statuses.${status}`)}
    </Text>
  );
}
