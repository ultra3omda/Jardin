'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { LongText } from '@/components/ui/long-text';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import {
  cancelOwnAppointment,
  hasStarted,
  isOpen,
  slotTime,
  useAppointmentTypes,
  useFreeSlots,
  useMyAppointments,
  type Appointment,
  type AppointmentSlot,
} from '@/lib/api/appointments';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { BookingModal } from './booking-modal';
import { CancelAppointment } from './cancel-appointment';
import { SlotsByPerson } from './slots-by-person';
import { StatusBadge } from './status-badge';

const EMPTY_CLASS = 'rounded-lg border bg-card p-6 text-sm text-muted-foreground';

/** Appointments for a parent: those they asked for, and the times they can choose. */
export function ParentAppointmentsClient(): JSX.Element {
  const t = useSchoolTexts('appointments');
  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} description={t('familyIntro')} />
      <section aria-labelledby="mine-heading" className="space-y-3">
        <h2 id="mine-heading" className="text-lg font-semibold">
          {t('mine')}
        </h2>
        <MyAppointments />
      </section>
      <section aria-labelledby="slots-heading" className="space-y-3">
        <h2 id="slots-heading" className="text-lg font-semibold">
          {t('freeSlots')}
        </h2>
        <FreeSlots />
      </section>
    </div>
  );
}

function MyAppointments(): JSX.Element {
  const t = useTranslations('appointments');
  const mine = useMyAppointments();
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  if (mine.isLoading) return <Skeleton className="h-20 w-full rounded-lg" />;
  if (mine.isError) return <ErrorRetry message={t('mineNotLoaded')} onRetry={mine.refetch} />;
  if (!mine.data?.length) return <p className={EMPTY_CLASS}>{t('noneYet')}</p>;
  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
        {mine.data.map((appointment) => (
          <MyAppointment
            key={appointment.id}
            appointment={appointment}
            onCancel={() => setToCancel(appointment)}
          />
        ))}
      </ul>
      {toCancel && (
        <CancelAppointment
          appointment={toCancel}
          other={toCancel.slot.staffName}
          cancel={(token) => cancelOwnAppointment(token, toCancel.id)}
          onClose={() => setToCancel(null)}
        />
      )}
    </>
  );
}

interface MyAppointmentProps {
  appointment: Appointment;
  onCancel: () => void;
}

function MyAppointment({ appointment, onCancel }: MyAppointmentProps): JSX.Element {
  const t = useTranslations('appointments');
  const tCommon = useTranslations('common');
  const { slot, status, typeName, studentName, note } = appointment;
  const when = t('when', slotTime(slot, useFormats()));
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-4 text-sm">
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium tabular-nums">{when}</p>
        {slot.staffName && <p>{t('with', { name: slot.staffName })}</p>}
        {typeName && <p className="text-ink-500">{typeName}</p>}
        {studentName && <p className="text-ink-500">{t('about', { name: studentName })}</p>}
        {note && <LongText text={note} about={when} className="text-ink-500" />}
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={status} />
        {isOpen(appointment) && !hasStarted(slot) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={tCommon('labelled', { label: tCommon('cancel'), value: when })}
            className="text-destructive"
            onClick={onCancel}
          >
            {tCommon('cancel')}
          </Button>
        )}
      </div>
    </li>
  );
}

function FreeSlots(): JSX.Element {
  const types = useAppointmentTypes();
  const [chosen, setChosen] = useState<AppointmentSlot | null>(null);
  return (
    <>
      <TimesToBook types={types} onPick={setChosen} />
      {/* Not inside the list: it stays open, with what is typed, when the last time is taken. */}
      {chosen && (
        <BookingModal slot={chosen} types={types.data ?? []} onClose={() => setChosen(null)} />
      )}
    </>
  );
}

interface TimesToBookProps {
  types: ReturnType<typeof useAppointmentTypes>;
  onPick: (slot: AppointmentSlot) => void;
}

function TimesToBook({ types, onPick }: TimesToBookProps): JSX.Element {
  const t = useTranslations('appointments');
  const slots = useFreeSlots();

  if (slots.isLoading || types.isLoading) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (slots.isError || types.isError) {
    const retry = (): void => [slots, types].forEach(({ refetch }) => refetch());
    return <ErrorRetry message={t('slotsNotLoaded')} onRetry={retry} />;
  }
  if (!slots.data?.length) return <p className={EMPTY_CLASS}>{t('noSlotYet')}</p>;
  if (!types.data?.length) {
    return (
      <div className="space-y-3">
        <p className={EMPTY_CLASS}>{t('noReasonYet')}</p>
        <SlotsByPerson slots={slots.data} />
      </div>
    );
  }
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('chooseTime')}</p>
      <SlotsByPerson
        slots={slots.data}
        action={{ nameOf: (slot) => t('bookNamed', slot), onPick }}
      />
    </>
  );
}
