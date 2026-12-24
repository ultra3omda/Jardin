import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import { slotTime, type Appointment } from '@/lib/api/appointments';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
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
  const { t } = useTranslation();
  const { slot, status, typeName, studentName, note } = appointment;
  const { day, hours } = slotTime(slot, useSchoolTimeZone());
  const when = [t('appointments.when', { day, hours })];
  if (host) when.push(t('appointments.with', { name: host }));
  const about = typeName ? [typeName] : [];
  if (studentName) about.push(t('appointments.about', { name: studentName }));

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
      <Text style={{ fontSize: 14, lineHeight: 20, color: colors.ink[900] }}>{listOf(when)}</Text>
      {about.length > 0 ? (
        <Text style={{ fontSize: 13, color: colors.ink[500] }}>{listOf(about)}</Text>
      ) : null}
      {note ? (
        <WrittenText style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700] }}>
          {note}
        </WrittenText>
      ) : null}
      {children}
    </View>
  );
}
