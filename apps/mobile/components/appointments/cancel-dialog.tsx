import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  const { id, slot } = appointment;
  const cancellation = useAppointmentChange(cancel);
  const { day, hours } = slotTime(slot, useSchoolTimeZone());
  const when = other
    ? t('appointments.whenWith', { day, hours, name: other })
    : `${t('appointments.when', { day, hours })}.`;
  const question = hasStarted(slot) ? when : `${when} ${t('appointments.cancelText')}`;

  return (
    <ConfirmDialog
      visible
      destructive
      title={t('appointments.cancelQuestion')}
      message={
        cancellation.error
          ? `${t('appointments.nothingCancelled')} ${cancellation.error.message}`
          : question
      }
      confirmLabel={t('appointments.yesCancel')}
      cancelLabel={t('appointments.noKeep')}
      loading={cancellation.isPending}
      onConfirm={() => cancellation.mutate(id, { onSuccess: onClose })}
      onCancel={onClose}
    />
  );
}
