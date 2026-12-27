'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { LongText } from '@/components/ui/long-text';
import { Notice } from '@/components/ui/notice';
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
import { cn } from '@/lib/utils';

import { BookingModal } from './booking-modal';
import { CancelAppointment } from './cancel-appointment';
import { SlotsByPerson } from './slots-by-person';
import { StatusBadge } from './status-badge';

/** Nothing to list: a sentence on the paper, not one more card. */
const NOTHING_CLASS = 'text-sm text-muted-foreground';
/** The title of a part of the page: 18 / 26. */
const SECTION_TITLE_CLASS = 'text-lg font-semibold leading-[1.625rem] text-foreground';

/** Appointments for a parent: those they asked for, and the times they can choose. */
export function ParentAppointmentsClient(): JSX.Element {
  const t = useSchoolTexts('appointments');
  const freeTimes = useRef<HTMLHeadingElement>(null);
  /** Brings the times to choose from under the eyes, and under the keyboard. */
  function showFreeTimes(): void {
    // A browser too old to scroll there still gets the focus, which scrolls too.
    freeTimes.current?.scrollIntoView?.({ block: 'start' });
    freeTimes.current?.focus();
  }
  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} description={t('familyIntro')} />
      <section aria-labelledby="mine-heading" className="space-y-3">
        <h2 id="mine-heading" className={SECTION_TITLE_CLASS}>
          {t('mine')}
        </h2>
        <MyAppointments onAsk={showFreeTimes} />
      </section>
      <section aria-labelledby="slots-heading" className="space-y-3">
        <h2
          id="slots-heading"
          ref={freeTimes}
          tabIndex={-1}
          className={cn(
            SECTION_TITLE_CLASS,
            'w-fit scroll-mt-4 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          )}
        >
          {t('freeSlots')}
        </h2>
        <FreeSlots />
      </section>
    </div>
  );
}

/** `onAsk` leads to the times that can be booked. */
function MyAppointments({ onAsk }: { onAsk: () => void }): JSX.Element {
  const t = useTranslations('appointments');
  const mine = useMyAppointments();
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
  const slots = useFreeSlots();
  const types = useAppointmentTypes();
  // Without a free time and a reason to choose, there is nothing to ask for yet.
  const canAsk = Boolean(slots.data?.length && types.data?.length);

  if (mine.isLoading) return <Skeleton className="h-20 w-full rounded-lg" />;
  if (mine.isError) return <ErrorRetry message={t('mineNotLoaded')} onRetry={mine.refetch} />;
  if (!mine.data?.length) {
    return (
      <EmptyState
        illustration="aucun-rendez-vous"
        title={t('nonePlanned')}
        description={t('nonePlannedText')}
        action={canAsk ? { label: t('ask'), onClick: onAsk } : undefined}
      />
    );
  }
  return (
    <>
      <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card">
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
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-3 text-sm sm:px-5">
      <div className="min-w-0 space-y-0.5">
        <p className="text-base font-semibold tabular-nums leading-6 text-foreground first-letter:capitalize">
          {when}
        </p>
        {slot.staffName && <p>{t('with', { name: slot.staffName })}</p>}
        {typeName && <p className="text-muted-foreground">{typeName}</p>}
        {studentName && (
          <p className="text-muted-foreground">{t('about', { name: studentName })}</p>
        )}
        {note && <LongText text={note} about={when} className="text-muted-foreground" />}
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={status} />
        {isOpen(appointment) && !hasStarted(slot) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={tCommon('labelled', { label: tCommon('cancel'), value: when })}
            className="text-negative hover:bg-negative-soft"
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
  if (!slots.data?.length) return <p className={NOTHING_CLASS}>{t('noSlotYet')}</p>;
  if (!types.data?.length) {
    return (
      <div className="space-y-3">
        <Notice announce={false}>{t('noReasonYet')}</Notice>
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
