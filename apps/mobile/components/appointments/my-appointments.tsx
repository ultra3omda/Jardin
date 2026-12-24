import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import {
  cancelOwnAppointment,
  hasStarted,
  isOpen,
  isOver,
  useMyAppointments,
  type Appointment,
} from '@/lib/api/appointments';
import { AppointmentCard } from './appointment-card';
import { CancelDialog } from './cancel-dialog';
import { SectionTitle } from './section-title';

/** What a parent has asked for, the next appointment first. */
export function MyAppointments() {
  const mine = useMyAppointments();
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
  const upcoming = mine.data?.filter(({ slot }) => !isOver(slot));

  return (
    <View>
      <SectionTitle>Mes rendez-vous</SectionTitle>
      {mine.isPending ? <Skeleton height={96} radius={radius.lg} /> : null}
      {mine.isLoadingError ? (
        <ErrorState
          message="Impossible de charger vos rendez-vous."
          onRetry={() => void mine.refetch()}
        />
      ) : null}
      {upcoming?.length === 0 ? (
        <Text style={{ fontSize: 14, color: colors.ink[500] }}>Aucun rendez-vous à venir.</Text>
      ) : null}
      {upcoming?.map((appointment) => (
        <MyAppointment
          key={appointment.id}
          appointment={appointment}
          onCancel={() => setToCancel(appointment)}
        />
      ))}
      {toCancel ? (
        <CancelDialog
          appointment={toCancel}
          other={toCancel.slot.staffName}
          cancel={cancelOwnAppointment}
          onClose={() => setToCancel(null)}
        />
      ) : null}
    </View>
  );
}

/** Those whose time has passed, the latest first; nothing while there is none. */
export function PastAppointments() {
  const past = useMyAppointments().data?.filter(({ slot }) => isOver(slot));
  if (!past?.length) return null;
  return (
    <View>
      <SectionTitle>Rendez-vous passés</SectionTitle>
      {past.map((appointment) => (
        <MyAppointment key={appointment.id} appointment={appointment} />
      ))}
    </View>
  );
}

interface MyAppointmentProps {
  appointment: Appointment;
  onCancel?: () => void;
}

function MyAppointment({ appointment, onCancel }: MyAppointmentProps) {
  const host = appointment.slot.staffName ?? 'Compte supprimé';
  const canCancel = isOpen(appointment) && !hasStarted(appointment.slot);
  return (
    <AppointmentCard appointment={appointment} other={host}>
      {onCancel && canCancel ? (
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          <Button
            label="Annuler"
            accessibilityLabel={`Annuler le rendez-vous avec ${host}`}
            variant="secondary"
            onPress={onCancel}
          />
        </View>
      ) : null}
    </AppointmentCard>
  );
}
