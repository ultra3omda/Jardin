import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text, haptic, useToast } from '@klasso/ui-mobile';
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
import { useActionName } from './use-action-name';
import { SPOTS } from '@/lib/illustrations';

const EMPTY = {
  upcoming: { title: 'appointments.noneUpcoming', text: 'appointments.noneUpcomingText' },
  past: { title: 'appointments.nonePast', text: 'appointments.nonePastText' },
} as const;

/** The appointments that families asked for, and what the team answers. */
export function Agenda({ period }: { period: Period }) {
  const { t } = useTranslation();
  const list = useAgenda(period);
  const keepsOneAgenda = useAuthStore((s) => s.user?.role === 'TEACHER');
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('appointments.count', { count })}
        empty={{
          picture: SPOTS['aucun-rendez-vous'],
          title: t(EMPTY[period].title),
          description: t(EMPTY[period].text),
        }}
        loadError={t('appointments.notLoaded')}
        renderItem={(appointment) => (
          <AppointmentCard
            appointment={appointment}
            other={appointment.parentName ?? t('appointments.deletedAccount')}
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

type Answer = Exclude<AppointmentStatus, 'REQUESTED' | 'CANCELLED'>;

/**
 * What the button of each answer says: it names the action. The chip then names the state it
 * leaves (`appointments.statuses`), and the toast says that it is done (`appointments.done`).
 */
const ANSWERS = {
  CONFIRMED: 'common.confirm',
  COMPLETED: 'appointments.answers.COMPLETED',
  NO_SHOW: 'appointments.answers.NO_SHOW',
} as const satisfies Record<Answer, string>;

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
  const { t } = useTranslation();
  const nameOfAction = useActionName(appointment.parentName);
  const toast = useToast();
  const answer = useAppointmentChange((status: Answer) =>
    setAppointmentStatus(appointment.id, status),
  );
  const give = (status: Answer) =>
    answer.mutate(status, {
      onSuccess: () => {
        haptic('success');
        toast.show({ message: t(`appointments.done.${status}`), role: 'positive' });
      },
    });
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {answersTo(appointment).map((status) => (
          <Button
            key={status}
            label={t(ANSWERS[status])}
            accessibilityLabel={nameOfAction(t(ANSWERS[status]))}
            // One card for each request: none of their answers is the one filled button of a screen.
            variant="secondary"
            loading={answer.isPending && answer.variables === status}
            disabled={answer.isPending}
            onPress={() => give(status)}
          />
        ))}
        <Button
          label={t('common.cancel')}
          accessibilityLabel={nameOfAction(t('common.cancel'))}
          variant="ghost"
          disabled={answer.isPending}
          onPress={onCancel}
        />
      </View>
      {answer.error ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert" style={{ marginTop: 8 }}>
          {answer.error.message}
        </Text>
      ) : null}
    </>
  );
}
