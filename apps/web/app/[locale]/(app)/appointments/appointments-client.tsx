'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import {
  APPOINTMENTS,
  deleteSlot,
  slotTime,
  useAppointmentTypes,
  useFreeSlots,
  type AppointmentSlot,
} from '@/lib/api/appointments';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

import { Agenda } from './agenda';
import { CreateSlotModal } from './create-slot-modal';
import { CreateTypeModal } from './create-type-modal';
import { SlotsByPerson } from './slots-by-person';

/** Nothing to list: a sentence on the paper, not one more card. */
const NOTHING_CLASS = 'text-sm text-muted-foreground';
/** The title of a part of the page: 18 / 26. */
const SECTION_TITLE_CLASS = 'text-lg font-semibold leading-[1.625rem] text-foreground';

/** Appointments for the team: what families ask, the times on offer and the reasons to choose from. */
export function AppointmentsClient(): JSX.Element {
  const t = useTranslations('appointments');
  const [isOpening, setOpening] = useState(false);
  return (
    <div className="space-y-8">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          <Button type="button" onClick={() => setOpening(true)}>
            {t('newSlot')}
          </Button>
        }
      />
      <Agenda />
      <FreeSlots />
      <Types />
      {isOpening && <CreateSlotModal onClose={() => setOpening(false)} />}
    </div>
  );
}

function FreeSlots(): JSX.Element {
  const t = useTranslations('appointments');
  const slots = useFreeSlots();
  const [toDelete, setToDelete] = useState<AppointmentSlot | null>(null);
  return (
    <section aria-labelledby="slots-heading" className="space-y-3">
      <h2 id="slots-heading" className={SECTION_TITLE_CLASS}>
        {t('freeSlots')}
      </h2>
      {slots.isLoading ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : slots.isError ? (
        <ErrorRetry message={t('slotsNotLoaded')} onRetry={slots.refetch} />
      ) : slots.data?.length ? (
        <SlotsByPerson
          slots={slots.data}
          action={{
            nameOf: (slot) => t('removeNamed', slot),
            icon: <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />,
            onPick: setToDelete,
          }}
        />
      ) : (
        <p className={NOTHING_CLASS}>{t('noSlot')}</p>
      )}
      {toDelete && <DeleteSlot slot={toDelete} onClose={() => setToDelete(null)} />}
    </section>
  );
}

function DeleteSlot({ slot, onClose }: { slot: AppointmentSlot; onClose: () => void }) {
  const t = useTranslations('appointments');
  const name = slot.staffName ?? t('deletedAccount');
  const when = t('whenWith', { ...slotTime(slot, useFormats()), name });
  return (
    <ConfirmAction
      title={t('removeSlotQuestion')}
      description={`${when} ${t('removeSlotText')}`}
      confirmLabel={t('removeSlot')}
      destructive
      action={(token) => deleteSlot(token, slot.id)}
      refresh={[APPOINTMENTS]}
      done={t('slotRemoved')}
      onClose={onClose}
    />
  );
}

function Types(): JSX.Element {
  const t = useTranslations('appointments');
  const types = useAppointmentTypes();
  const canCreate = useAuthStore((s) => s.user?.role !== 'TEACHER');
  const [isCreating, setCreating] = useState(false);
  return (
    <section aria-labelledby="types-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="types-heading" className={SECTION_TITLE_CLASS}>
          {t('types')}
        </h2>
        {canCreate && (
          <Button type="button" variant="outline" size="sm" onClick={() => setCreating(true)}>
            {t('newType')}
          </Button>
        )}
      </div>
      {types.isLoading ? (
        <Skeleton className="h-9 w-64 rounded-full" />
      ) : types.isError ? (
        <ErrorRetry message={t('typesNotLoaded')} onRetry={types.refetch} />
      ) : types.data?.length ? (
        <ul className="flex flex-wrap gap-2">
          {types.data.map(({ id, name, durationMin }) => (
            <li
              key={id}
              className="inline-flex items-center gap-2 rounded-full bg-sunken px-3 py-1.5 text-sm text-foreground"
            >
              <span dir="auto" className="font-medium">
                {name}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {t('minutes', { minutes: durationMin })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={NOTHING_CLASS}>{t('noType')}</p>
      )}
      {isCreating && <CreateTypeModal onClose={() => setCreating(false)} />}
    </section>
  );
}
