import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  hasStarted,
  isOpen,
  setAppointmentStatus,
  useAgenda,
  useAppointmentChange,
  type Appointment,
  type AppointmentStatus,
  type Period,
} from '@/lib/api/appointments';
import { useAuthStore } from '@/lib/auth/store';
import { AppointmentCard } from './appointment-card';
import { CancelDialog } from './cancel-dialog';

const EMPTY = {
  upcoming: {
    icon: 'calendar-clear-outline',
    title: 'Aucun rendez-vous à venir',
    description:
      'Les demandes des parents arrivent ici, sur les créneaux que vous ouvrez depuis le site.',
  },
  past: {
    icon: 'calendar-clear-outline',
    title: 'Aucun rendez-vous passé',
    description: 'Vous pourrez y noter si la famille est venue.',
  },
} as const;

/** The appointments that families asked for, and what the team answers. */
export function Agenda({ period }: { period: Period }) {
  const list = useAgenda(period);
  const keepsOneAgenda = useAuthStore((s) => s.user?.role === 'TEACHER');
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => `${count} rendez-vous`}
        empty={EMPTY[period]}
        loadError="Impossible de charger les rendez-vous."
        renderItem={(appointment) => (
          <AppointmentCard
            appointment={appointment}
            other={nameOf(appointment)}
            host={keepsOneAgenda ? null : appointment.slot.staffName}
          >
            {isOpen(appointment) ? (
              <Answers appointment={appointment} onCancel={() => setToCancel(appointment)} />
            ) : null}
          </AppointmentCard>
        )}
      />
      {toCancel ? (
        <CancelDialog
          appointment={toCancel}
          other={toCancel.parentName}
          cancel={(id) => setAppointmentStatus(id, 'CANCELLED')}
          onClose={() => setToCancel(null)}
        />
      ) : null}
    </View>
  );
}

function nameOf({ parentName }: Appointment): string {
  return parentName ?? 'Compte supprimé';
}

type Answer = Exclude<AppointmentStatus, 'REQUESTED' | 'CANCELLED'>;

/** What the button says, then the same for a screen reader, which does not see the card. */
const ANSWERS: Record<Answer, { label: string; about: string }> = {
  CONFIRMED: { label: 'Confirmer', about: 'Confirmer le rendez-vous avec' },
  COMPLETED: { label: 'Terminé', about: 'Terminé : le rendez-vous avec' },
  NO_SHOW: { label: 'Absent', about: 'Absent : le rendez-vous avec' },
};

/** Whether the family came is only known once the time has come; it is too late then to confirm. */
function answersTo({ status, slot }: Appointment): Answer[] {
  if (hasStarted(slot)) return ['COMPLETED', 'NO_SHOW'];
  return status === 'REQUESTED' ? ['CONFIRMED'] : [];
}

interface AnswersProps {
  appointment: Appointment;
  onCancel: () => void;
}

function Answers({ appointment, onCancel }: AnswersProps) {
  const other = nameOf(appointment);
  const answer = useAppointmentChange((status: Answer) =>
    setAppointmentStatus(appointment.id, status),
  );
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {answersTo(appointment).map((status) => (
          <Button
            key={status}
            label={ANSWERS[status].label}
            accessibilityLabel={`${ANSWERS[status].about} ${other}`}
            variant={status === 'CONFIRMED' ? 'primary' : 'secondary'}
            loading={answer.isPending && answer.variables === status}
            disabled={answer.isPending}
            onPress={() => answer.mutate(status)}
          />
        ))}
        <Button
          label="Annuler"
          accessibilityLabel={`Annuler le rendez-vous avec ${other}`}
          variant="ghost"
          disabled={answer.isPending}
          onPress={onCancel}
        />
      </View>
      <Refusal error={answer.error} />
    </>
  );
}
