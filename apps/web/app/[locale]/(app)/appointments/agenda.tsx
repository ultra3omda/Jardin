'use client';

import { whose } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  UnderName,
  WIDE_ONLY,
} from '@/components/ui/data-table';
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
import { cn } from '@/lib/utils';

import { CancelAppointment } from './cancel-appointment';
import { StatusBadge } from './status-badge';

const PERIODS: Period[] = ['upcoming', 'past'];

/** A cell of several lines: who, about whom; the day, the hours, with whom. */
const CELL = 'py-3';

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
      <EmptyState illustration="aucun-rendez-vous" title={t(title)} description={t(description)} />
    );
  }
  const columns = [t('parent'), tFields('type'), t('slot'), tFields('status')];
  return (
    <div className="space-y-4">
      <Table label={t('title')} isStale={list.isStale}>
        <TableHead>
          {columns.map((column, index) => (
            <Th key={column} className={cn(index > 0 && WIDE_ONLY)}>
              {column}
            </Th>
          ))}
          <Th isActions>{tCommon('actions')}</Th>
        </TableHead>
        <TableBody>
          {list.items.map((appointment) => (
            <AgendaRow
              key={appointment.id}
              appointment={appointment}
              onCancel={() => setToCancel(appointment)}
            />
          ))}
        </TableBody>
      </Table>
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
  const about = (
    <>
      <p>{typeName ?? '—'}</p>
      {note && <LongText text={note} about={parent} className="mt-1 text-muted-foreground" />}
    </>
  );
  const when = (
    <>
      <p className="first-letter:capitalize">{day}</p>
      <p className="tabular-nums">{hours}</p>
      {!keepsOneAgenda && slot.staffName && (
        <p className="text-muted-foreground">{t('with', { name: slot.staffName })}</p>
      )}
    </>
  );
  return (
    <Tr className="align-top">
      <Td className={cn(CELL, 'min-w-40')}>
        <p className="font-medium text-foreground">{parent}</p>
        {studentName && (
          <p className="text-muted-foreground">{t('about', { name: studentName })}</p>
        )}
        <UnderName>
          {when}
          {about}
          <StatusBadge status={status} />
        </UnderName>
      </Td>
      <Td className={cn(CELL, WIDE_ONLY, 'min-w-48 max-w-xs')}>{about}</Td>
      <Td className={cn(CELL, WIDE_ONLY, 'whitespace-nowrap')}>{when}</Td>
      <Td className={cn(CELL, WIDE_ONLY)}>
        <StatusBadge status={status} />
      </Td>
      <Td className="py-2">
        {isOpen(appointment) && (
          <Answers appointment={appointment} parent={parent} onCancel={onCancel} />
        )}
      </Td>
    </Tr>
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
    status === 'CONFIRMED' ? tCommon('confirm') : t(`answers.${status}`);
  const named = (label: string) => tCommon('labelled', { label, value: t('of', whose(parent)) });

  return (
    <div className="flex flex-wrap gap-2">
      {answersTo(appointment).map((status) => (
        <Button
          key={status}
          type="button"
          size="sm"
          // The one filled button of the page opens a time slot: an answer is outlined.
          variant="outline"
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
        className="text-negative hover:bg-negative-soft"
        disabled={answer.isPending}
        onClick={onCancel}
      >
        {tCommon('cancel')}
      </Button>
    </div>
  );
}
