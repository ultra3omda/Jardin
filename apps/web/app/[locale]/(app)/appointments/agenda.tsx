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
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';

import { CancelAppointment } from './cancel-appointment';
import { StatusBadge } from './status-badge';

const PERIODS: Period[] = ['upcoming', 'past'];

const NOTHING = {
  upcoming: { title: 'noneUpcoming', description: 'noneUpcomingText' },
  past: { title: 'nonePast', description: 'nonePastText' },
} as const;

/** The appointments that the person signed in keeps, and what they answer. */
export function Agenda(): JSX.Element {
  const t = useTranslations('appointments');
  const [period, setPeriod] = useState<Period>('upcoming');
  return (
    <section aria-label={t('title')} className="space-y-4">
      <Tabs
        label={t('show')}
        tabs={PERIODS.map((id) => ({ id, label: t(`periods.${id}`) }))}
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
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const list = usePagedList([APPOINTMENTS, 'agenda', period], (token, request) =>
    listAgenda(token, period, request),
  );
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  if (list.isLoading) return <TableSkeleton rows={4} cols={5} />;
  if (list.isError) return <ErrorRetry message={t('notLoaded')} onRetry={list.refetch} />;
  if (list.total === 0) {
    const { title, description } = NOTHING[period];
    return (
      <EmptyState
        icon={<CalendarClock className="h-8 w-8" />}
        title={t(title)}
        description={t(description)}
      />
    );
  }
  const columns = [t('parent'), tFields('type'), t('slot'), tFields('status'), tCommon('actions')];
  return (
    <div className="space-y-4">
      <div aria-busy={list.isStale} className="overflow-x-auto rounded-xl border bg-card">
        <table className="min-w-full divide-y divide-border text-start text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {columns.map((column) => (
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
  const t = useTranslations('appointments');
  const keepsOneAgenda = useAuthStore((s) => s.user?.role === 'TEACHER');
  const { slot, status, note, typeName, studentName } = appointment;
  const { day, hours } = slotTime(slot, useFormats());
  const parent = appointment.parentName ?? t('deletedAccount');
  return (
    <tr className="align-top">
      <td className="min-w-40 px-4 py-3">
        <p className="font-medium">{parent}</p>
        {studentName && <p className="text-ink-500">{t('about', { name: studentName })}</p>}
      </td>
      <td className="min-w-48 max-w-xs px-4 py-3">
        <p>{typeName ?? '—'}</p>
        {note && <LongText text={note} about={parent} className="mt-1 text-ink-500" />}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <p>{day}</p>
        <p className="tabular-nums">{hours}</p>
        {!keepsOneAgenda && slot.staffName && (
          <p className="text-ink-500">{t('with', { name: slot.staffName })}</p>
        )}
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

/** Whether the family came is only known once the time has come; it is too late then to confirm. */
function answersTo({ status, slot }: Appointment): Answer[] {
  if (hasStarted(slot)) return ['COMPLETED', 'NO_SHOW'];
  return status === 'REQUESTED' ? ['CONFIRMED'] : [];
}

function Answers({ appointment, parent, onCancel }: RowProps & { parent: string }): JSX.Element {
  const t = useTranslations('appointments');
  const tCommon = useTranslations('common');
  const answer = useSetAppointmentStatus();
  const errorText = useErrorMessage();
  const toast = useToast();
  const send = (status: Answer): void =>
    answer.mutate(
      { id: appointment.id, status },
      {
        onSuccess: () => toast.success(t(`done.${status}`)),
        onError: (error) => toast.error(errorText(error)),
      },
    );
  const labelOf = (status: Answer) =>
    status === 'CONFIRMED' ? tCommon('confirm') : t(`statuses.${status}`);
  const named = (label: string) => tCommon('labelled', { label, value: t('of', { name: parent }) });

  return (
    <div className="flex flex-wrap gap-2">
      {answersTo(appointment).map((status) => (
        <Button
          key={status}
          type="button"
          size="sm"
          variant={status === 'CONFIRMED' ? 'default' : 'outline'}
          aria-label={named(labelOf(status))}
          disabled={answer.isPending}
          onClick={() => send(status)}
        >
          {labelOf(status)}
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label={named(tCommon('cancel'))}
        className="text-destructive"
        disabled={answer.isPending}
        onClick={onCancel}
      >
        {tCommon('cancel')}
      </Button>
    </div>
  );
}
