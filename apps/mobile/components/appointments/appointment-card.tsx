import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import { slotTime, type Appointment } from '@/lib/api/appointments';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { StatusBadge } from './status-badge';

interface AppointmentCardProps {
  appointment: Appointment;
  /** The one on the other side, for the reader. */
  other: string;
  /** The person of the school who is met, for those who read the agenda of several. */
  host?: string | null;
  /** What can be done with it. */
  children?: ReactNode;
}

/** An appointment: with whom, when, why and about whom. */
export function AppointmentCard({ appointment, other, host, children }: AppointmentCardProps) {
  const { slot, status, typeName, studentName, note } = appointment;
  const { day, hours } = slotTime(slot, useSchoolTimeZone());
  const about = [typeName, studentName && `pour ${studentName}`].filter(Boolean).join(', ');

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
        gap: 4,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
        >
          {other}
        </Text>
        <StatusBadge status={status} />
      </View>
      <Text style={{ fontSize: 14, lineHeight: 20, color: colors.ink[900] }}>
        {[`${day}, ${hours}`, host && `avec ${host}`].filter(Boolean).join(', ')}
      </Text>
      {about ? <Text style={{ fontSize: 13, color: colors.ink[500] }}>{about}</Text> : null}
      {note ? (
        <WrittenText style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700] }}>
          {note}
        </WrittenText>
      ) : null}
      {children}
    </View>
  );
}
