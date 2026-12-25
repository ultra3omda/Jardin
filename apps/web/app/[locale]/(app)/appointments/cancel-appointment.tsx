'use client';

import { useTranslations } from 'next-intl';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { APPOINTMENTS, hasStarted, slotTime, type Appointment } from '@/lib/api/appointments';
import { useFormats } from '@/lib/i18n/use-formats';

interface Props {
  appointment: Appointment;
  /** The person met, for the one who cancels. */
  other: string | null;
  cancel: (token: string) => Promise<Appointment>;
  onClose: () => void;
}

/** Asks before an appointment is cancelled: it cannot be taken back. */
export function CancelAppointment({ appointment, other, cancel, onClose }: Props): JSX.Element {
  const t = useTranslations('appointments');
  const { slot } = appointment;
  const { day, hours } = slotTime(slot, useFormats());
  const when = other ? t('whenWith', { day, hours, name: other }) : `${t('when', { day, hours })}.`;
  return (
    <ConfirmAction
      title={t('cancelQuestion')}
      description={hasStarted(slot) ? when : `${when} ${t('cancelText')}`}
      confirmLabel={t('cancel')}
      cancelLabel={t('keep')}
      destructive
      action={cancel}
      refresh={[APPOINTMENTS]}
      done={t('cancelled')}
      onClose={onClose}
    />
  );
}
