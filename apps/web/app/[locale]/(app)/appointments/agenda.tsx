'use client';

import { CalendarClock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { LongText } from '@/components/ui/long-text';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Tabs } from '@/components/ui/tabs';
import {
  APPOINTMENTS,
  hasStarted,
  isOpen,
  listAgenda,
  setAppointmentStatus,
  slotTime,
  useSetAppointmentStatus,
  type Appointment,
  type AppointmentStatus,
  type Period,
} from '@/lib/api/appointments';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useToast } from '@/lib/ui/use-toast';

import { CancelAppointment } from './cancel-appointment';
import { StatusBadge } from './status-badge';

const PERIODS: Array<{ id: Period; label: string }> = [
  { id: 'upcoming', label: 'À venir' },
  { id: 'past', label: 'Passés' },
];

const EMPTY: Record<Period, { title: string; description: string }> = {
  upcoming: {
    title: 'Aucun rendez-vous à venir',
    description: 'Les demandes des parents arrivent ici, sur les créneaux que vous ouvrez.',
  },
  past: {
    title: 'Aucun rendez-vous passé',
    description: 'Vous pourrez y noter si la famille est venue.',
  },
};

/** The appointments that the person signed in keeps, and what they answer. */
export function Agenda(): JSX.Element {
  const [period, setPeriod] = useState<Period>('upcoming');
  return (
    <section aria-label="Rendez-vous" className="space-y-4">
      <Tabs
        label="Période"
        tabs={PERIODS}
        active={period}
        onChange={(id) => setPeriod(id as Period)}
      >
        <AgendaPage key={period} period={period} />
      </Tabs>
    </section>
  );
}

function AgendaPage({ period }: { period: Period }): JSX.Element {
  const t = useTranslations('appointments');
  const list = usePagedList([APPOINTMENTS, 'agenda', period], (token, request) =>
    listAgenda(token, period, request),
  );
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  if (list.isLoading) return <TableSkeleton rows={4} cols={5} />;
  if (list.isError) {
    return <ErrorRetry message="Impossible de charger les rendez-vous." onRetry={list.refetch} />;
  }
  if (list.total === 0) {
    return <EmptyState icon={<CalendarClock className="h-8 w-8" />} {...EMPTY[period]} />;
  }
  return (
    <div className="space-y-4">
      {/* Positioned: the `sr-only` words of the buttons would otherwise widen the page. */}
      <div aria-busy={list.isStale} className="relative overflow-x-auto rounded-xl border bg-card">
        <table className="min-w-full divide-y divide-border text-start text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {['Parent', 'Type', 'Créneau', 'Statut', 'Actions'].map((column) => (
                <th key={column} scope="col" className="px-4 py-3 text-start font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.items.map((appointment) => (
              <AgendaRow
                key={appointment.id}
                appointment={appointment}
                onCancel={() => setToCancel(appointment)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <ListPagination {...list} counted={t('count', { count: list.total })} />
      {toCancel && (
        <CancelAppointment
          appointment={toCancel}
          other={toCancel.parentName}
          cancel={(token) => setAppointmentStatus(token, { id: toCancel.id, status: 'CANCELLED' })}
          onClose={() => setToCancel(null)}
        />
      )}
    </div>
  );
}

interface RowProps {
  appointment: Appointment;
  onCancel: () => void;
}

function AgendaRow({ appointment, onCancel }: RowProps): JSX.Element {
  const keepsOneAgenda = useAuthStore((s) => s.user?.role === 'TEACHER');
  const { slot, status, note, typeName, studentName } = appointment;
  const { day, hours } = slotTime(slot, useSchoolClock());
  const parent = appointment.parentName ?? 'Compte supprimé';
  return (
    <tr className="align-top">
      <td className="min-w-40 px-4 py-3">
        <p className="font-medium">{parent}</p>
        {studentName && <p className="text-ink-500">pour {studentName}</p>}
      </td>
      <td className="min-w-48 max-w-xs px-4 py-3">
        <p>{typeName ?? '—'}</p>
        {note && <LongText text={note} about={parent} className="mt-1 text-ink-500" />}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <p>{day}</p>
        <p className="tabular-nums">{hours}</p>
        {!keepsOneAgenda && slot.staffName && <p className="text-ink-500">avec {slot.staffName}</p>}
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={status} />
      </td>
      <td className="px-4 py-3">
        {isOpen(appointment) && (
          <Answers appointment={appointment} parent={parent} onCancel={onCancel} />
        )}
      </td>
    </tr>
  );
}

type Answer = Exclude<AppointmentStatus, 'REQUESTED' | 'CANCELLED'>;

const ANSWERS: Record<Answer, { label: string; done: string }> = {
  CONFIRMED: { label: 'Confirmer', done: 'Rendez-vous confirmé.' },
  COMPLETED: { label: 'Terminé', done: 'Rendez-vous terminé.' },
  NO_SHOW: { label: 'Absent', done: 'Absence notée.' },
};

/** Whether the family came is only known once the time has come; it is too late then to confirm. */
function answersTo({ status, slot }: Appointment): Answer[] {
  if (hasStarted(slot)) return ['COMPLETED', 'NO_SHOW'];
  return status === 'REQUESTED' ? ['CONFIRMED'] : [];
}

function Answers({ appointment, parent, onCancel }: RowProps & { parent: string }): JSX.Element {
  const answer = useSetAppointmentStatus();
  const errorText = useErrorMessage();
  const toast = useToast();
  const send = (status: Answer): void =>
    answer.mutate(
      { id: appointment.id, status },
      {
        onSuccess: () => toast.success(ANSWERS[status].done),
        onError: (error) => toast.error(errorText(error)),
      },
    );
  const about = <span className="sr-only">: rendez-vous de {parent}</span>;

  return (
    <div className="flex flex-wrap gap-2">
      {answersTo(appointment).map((status) => (
        <Button
          key={status}
          type="button"
          size="sm"
          variant={status === 'CONFIRMED' ? 'default' : 'outline'}
          disabled={answer.isPending}
          onClick={() => send(status)}
        >
          {ANSWERS[status].label} {about}
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="text-destructive"
        disabled={answer.isPending}
        onClick={onCancel}
      >
        Annuler {about}
      </Button>
    </div>
  );
}
