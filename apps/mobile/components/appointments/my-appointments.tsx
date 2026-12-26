import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ErrorState, Skeleton, Text } from '@klasso/ui-mobile';
import { Coming } from '@/components/ui/coming';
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

/** A card with a name, a time and what it is about. */
const CARD_HEIGHT = 112;
const HEADING = { marginBottom: 12 } as const;

/** What a parent has asked for, the next appointment first. */
export function MyAppointments() {
  const { t } = useTranslation();
  const mine = useMyAppointments();
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
  const upcoming = mine.data?.filter(({ slot }) => !isOver(slot));

  return (
    <View>
      <Text variant="section" accessibilityRole="header" style={HEADING}>
        {t('appointments.mine')}
      </Text>
      {mine.isPending ? (
        <Coming label={t('common.loading')}>
          <Skeleton height={CARD_HEIGHT} shape="block" />
        </Coming>
      ) : null}
      {mine.isLoadingError ? (
        <ErrorState message={t('appointments.mineNotLoaded')} onRetry={() => void mine.refetch()} />
      ) : null}
      {upcoming?.length === 0 ? <Text tone="muted">{t('appointments.noneUpcoming')}</Text> : null}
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
      <Text variant="section" accessibilityRole="header" style={HEADING}>
        {t('appointments.pastOnes')}
      </Text>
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
