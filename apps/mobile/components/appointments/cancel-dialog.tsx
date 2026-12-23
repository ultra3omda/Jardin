import { ConfirmDialog } from '@klasso/ui-mobile';
import {
  hasStarted,
  slotTime,
  useAppointmentChange,
  type Appointment,
} from '@/lib/api/appointments';
import { useSchoolTimeZone } from '@/lib/api/school-day';

interface CancelDialogProps {
  appointment: Appointment;
  /** The person met, for the one who cancels. */
  other: string | null;
  cancel: (id: string) => Promise<Appointment>;
  onClose: () => void;
}

/** Asks before an appointment is cancelled: it cannot be taken back. A failure is said in place. */
export function CancelDialog({ appointment, other, cancel, onClose }: CancelDialogProps) {
  const { id, slot } = appointment;
  const cancellation = useAppointmentChange(cancel);
  const { day, hours } = slotTime(slot, useSchoolTimeZone());
  const when = `${day}, ${hours}${other ? `, avec ${other}` : ''}.`;
  const question = hasStarted(slot)
    ? when
    : `${when} Cette personne sera prévenue, et le créneau pourra être réservé par une autre famille.`;

  return (
    <ConfirmDialog
      visible
      destructive
      title="Annuler ce rendez-vous ?"
      message={cancellation.error ? `Rien n'est annulé. ${cancellation.error.message}` : question}
      confirmLabel="Oui, annuler"
      cancelLabel="Non, garder"
      loading={cancellation.isPending}
      onConfirm={() => cancellation.mutate(id, { onSuccess: onClose })}
      onCancel={onClose}
    />
  );
}
