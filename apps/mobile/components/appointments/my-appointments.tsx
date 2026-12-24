import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { SectionTitle } from '@/components/ui/section-title';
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
import { useActionName } from './use-action-name';

/** What a parent has asked for, the next appointment first. */
export function MyAppointments() {
  const { t } = useTranslation();
  const mine = useMyAppointments();
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
  const upcoming = mine.data?.filter(({ slot }) => !isOver(slot));

  return (
    <View>
      <SectionTitle>{t('appointments.mine')}</SectionTitle>
      {mine.isPending ? <Skeleton height={96} radius={radius.lg} /> : null}
      {mine.isLoadingError ? (
        <ErrorState message={t('appointments.mineNotLoaded')} onRetry={() => void mine.refetch()} />
      ) : null}
      {upcoming?.length === 0 ? (
        <Text style={{ fontSize: 14, color: colors.ink[500] }}>
          {t('appointments.noneUpcoming')}
        </Text>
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
  const { t } = useTranslation();
  const past = useMyAppointments().data?.filter(({ slot }) => isOver(slot));
  if (!past?.length) return null;
  return (
    <View>
      <SectionTitle>{t('appointments.pastOnes')}</SectionTitle>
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
  const { t } = useTranslation();
  const { staffName } = appointment.slot;
  const nameOfAction = useActionName(staffName);
  const canCancel = isOpen(appointment) && !hasStarted(appointment.slot);
  return (
    <AppointmentCard
      appointment={appointment}
      other={staffName ?? t('appointments.deletedAccount')}
    >
      {onCancel && canCancel ? (
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          <Button
            label={t('common.cancel')}
            accessibilityLabel={nameOfAction(t('common.cancel'))}
            variant="secondary"
            onPress={onCancel}
          />
        </View>
      ) : null}
    </AppointmentCard>
  );
}
