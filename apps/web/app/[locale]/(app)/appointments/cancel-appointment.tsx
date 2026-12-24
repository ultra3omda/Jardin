'use client';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { APPOINTMENTS, hasStarted, slotTime, type Appointment } from '@/lib/api/appointments';
import { useSchoolClock } from '@/lib/api/school-clock';

interface Props {
  appointment: Appointment;
  /** The person met, for the one who cancels. */
  other: string | null;
  cancel: (token: string) => Promise<Appointment>;
  onClose: () => void;
}

/** Asks before an appointment is cancelled: it cannot be taken back. */
export function CancelAppointment({ appointment, other, cancel, onClose }: Props): JSX.Element {
  const { slot } = appointment;
  const { day, hours } = slotTime(slot, useSchoolClock());
  const when = `${day}, ${hours}${other ? `, avec ${other}` : ''}.`;
  return (
    <ConfirmAction
      title="Annuler ce rendez-vous ?"
      description={
        hasStarted(slot)
          ? when
          : `${when} Cette personne sera prévenue, et le créneau pourra être réservé par une autre famille.`
      }
      confirmLabel="Annuler le rendez-vous"
      cancelLabel="Garder le rendez-vous"
      destructive
      action={cancel}
      refresh={[APPOINTMENTS]}
      done="Rendez-vous annulé."
      onClose={onClose}
    />
  );
}
