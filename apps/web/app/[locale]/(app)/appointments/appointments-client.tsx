'use client';

import { Trash2 } from 'lucide-react';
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
import { useSchoolClock } from '@/lib/api/school-clock';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { Agenda } from './agenda';
import { CreateSlotModal } from './create-slot-modal';
import { CreateTypeModal } from './create-type-modal';
import { SlotsByPerson } from './slots-by-person';

const EMPTY_CLASS = 'rounded-lg border bg-card p-6 text-sm text-muted-foreground';

/** Appointments for the team: what families ask, the times on offer and the reasons to choose from. */
export function AppointmentsClient(): JSX.Element {
  const [isOpening, setOpening] = useState(false);
  return (
    <div className="space-y-8">
      <PageHeader
        title="Rendez-vous"
        description="Répondez aux demandes des parents et ouvrez des créneaux."
        actions={
          <Button type="button" variant="accent" onClick={() => setOpening(true)}>
            + Nouveau créneau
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
  const slots = useFreeSlots();
  const [toDelete, setToDelete] = useState<AppointmentSlot | null>(null);
  return (
    <section aria-labelledby="slots-heading" className="space-y-3">
      <h2 id="slots-heading" className="text-lg font-semibold">
        Créneaux libres
      </h2>
      {slots.isLoading ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : slots.isError ? (
        <ErrorRetry message="Impossible de charger les créneaux." onRetry={slots.refetch} />
      ) : slots.data?.length ? (
        <SlotsByPerson
          slots={slots.data}
          action={{
            verb: 'Supprimer',
            icon: <Trash2 className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />,
            onPick: setToDelete,
          }}
        />
      ) : (
        <p className={EMPTY_CLASS}>
          Aucun créneau libre. Ouvrez-en pour que les parents puissent réserver.
        </p>
      )}
      {toDelete && <DeleteSlot slot={toDelete} onClose={() => setToDelete(null)} />}
    </section>
  );
}

function DeleteSlot({ slot, onClose }: { slot: AppointmentSlot; onClose: () => void }) {
  const { day, hours } = slotTime(slot, useSchoolClock());
  return (
    <ConfirmAction
      title="Supprimer ce créneau ?"
      description={`${day}, ${hours}, avec ${slot.staffName}. Les parents ne pourront plus le réserver.`}
      confirmLabel="Supprimer le créneau"
      destructive
      action={(token) => deleteSlot(token, slot.id)}
      refresh={[APPOINTMENTS]}
      done="Créneau supprimé."
      onClose={onClose}
    />
  );
}

function Types(): JSX.Element {
  const types = useAppointmentTypes();
  const canCreate = useAuthStore((s) => s.user?.role !== 'TEACHER');
  const [isCreating, setCreating] = useState(false);
  return (
    <section aria-labelledby="types-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="types-heading" className="text-lg font-semibold">
          Types de rendez-vous
        </h2>
        {canCreate && (
          <Button type="button" variant="outline" size="sm" onClick={() => setCreating(true)}>
            + Nouveau type
          </Button>
        )}
      </div>
      {types.isLoading ? (
        <Skeleton className="h-9 w-64 rounded-full" />
      ) : types.isError ? (
        <ErrorRetry message="Impossible de charger les types." onRetry={types.refetch} />
      ) : types.data?.length ? (
        <ul className="flex flex-wrap gap-2">
          {types.data.map(({ id, name, durationMin }) => (
            <li
              key={id}
              className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm"
            >
              <span className="font-medium">{name}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{durationMin} min</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={EMPTY_CLASS}>
          Aucun type pour l&apos;instant. Les parents en choisissent un pour réserver : sans lui,
          ils ne le peuvent pas.
        </p>
      )}
      {isCreating && <CreateTypeModal onClose={() => setCreating(false)} />}
    </section>
  );
}
