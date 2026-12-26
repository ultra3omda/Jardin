import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Text } from '@klasso/ui-mobile';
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
    <Card style={{ gap: 4, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 }}>
        <Text variant="cardTitle" accessibilityRole="header" style={{ flexGrow: 1, flexShrink: 1 }}>
          {other}
        </Text>
        <StatusBadge status={status} />
      </View>
      <Text>{listOf(when)}</Text>
      {about.length > 0 ? (
        <Text variant="hint" tone="muted">
          {listOf(about)}
        </Text>
      ) : null}
      {note ? <WrittenText variant="hint">{note}</WrittenText> : null}
      {children}
    </Card>
  );
}
