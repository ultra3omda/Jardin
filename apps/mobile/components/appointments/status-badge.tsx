import { Text } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { AppointmentStatus } from '@/lib/api/appointments';

const STATUS: Record<AppointmentStatus, { label: string; tint: string }> = {
  REQUESTED: { label: 'Demandé', tint: colors.gold[50] },
  CONFIRMED: { label: 'Confirmé', tint: colors.status.success100 },
  CANCELLED: { label: 'Annulé', tint: colors.ambre[50] },
  COMPLETED: { label: 'Terminé', tint: colors.status.info100 },
  NO_SHOW: { label: 'Absent', tint: colors.line },
};

/** Where an appointment stands: the word says it, the tint only helps to find it. */
export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, tint } = STATUS[status];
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
        backgroundColor: tint,
      }}
    >
      {label}
    </Text>
  );
}
