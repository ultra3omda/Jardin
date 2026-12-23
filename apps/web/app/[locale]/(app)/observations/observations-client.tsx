'use client';

import { Eye } from 'lucide-react';
import { useId, useState } from 'react';

import { ClassSelect } from '@/components/attendance/class-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClassChoices } from '@/lib/api/classroom';
import {
  listObservations,
  OBSERVATION_CATEGORY_LABELS,
  OBSERVATIONS_KEY,
  type Observation,
  type ObservationFilters,
} from '@/lib/api/observations';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { OBSERVATION_CATEGORIES } from '@/lib/validation/observations.schemas';
import { CreateObservationModal } from './create-observation-modal';
import { EditObservationModal } from './edit-observation-modal';
import { ObservationCard } from './observation-card';
import { ObservationRemoval, ObservationSharing } from './observation-question';

const PAGE_SIZE = 20;

type Choice = Required<Pick<ObservationFilters, 'classId' | 'category'>>;
const EVERYTHING: Choice = { classId: '', category: '' };

type ObservationAction = 'share' | 'edit' | 'delete';

/** What the staff reads about the pupils; the direction and the teachers write it. */
export function ObservationsClient() {
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const [choice, setChoice] = useState(EVERYTHING);
  const [page, setPage] = useState(1);
  const [isCreating, setCreating] = useState(false);
  const { data, isLoading, refetch } = useResource(
    [...OBSERVATIONS_KEY, 'staff', choice, page],
    (token) => listObservations(token, { ...choice, page, pageSize: PAGE_SIZE }),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Observations"
        description="Ce que l'équipe remarque dans le développement des élèves : langage, motricité, autonomie…"
        actions={
          canWrite && <Button onClick={() => setCreating(true)}>Nouvelle observation</Button>
        }
      />
      <ObservationsFilter
        choice={choice}
        onChoose={(change) => {
          setChoice({ ...choice, ...change });
          setPage(1);
        }}
      />
      {isLoading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : !data ? (
        <ErrorRetry message="Impossible de charger les observations." onRetry={refetch} />
      ) : data.total === 0 ? (
        <EmptyState
          icon={<Eye className="h-8 w-8" aria-hidden="true" />}
          title="Aucune observation"
          description={
            choice.classId || choice.category
              ? 'Rien ne correspond à ce choix.'
              : "Celles de l'équipe apparaîtront ici."
          }
        />
      ) : (
        <>
          <ObservationList observations={data.items} />
          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            noun={data.total > 1 ? 'observations' : 'observation'}
            onPage={setPage}
          />
        </>
      )}
      {isCreating && <CreateObservationModal onClose={() => setCreating(false)} />}
    </div>
  );
}

function ObservationsFilter({
  choice,
  onChoose,
}: {
  choice: Choice;
  onChoose: (change: Partial<Choice>) => void;
}) {
  const id = useId();
  const { groups } = useClassChoices();
  return (
    <div className="flex flex-wrap gap-3">
      <label htmlFor={`${id}-class`} className="sr-only">
        Classe
      </label>
      <ClassSelect
        id={`${id}-class`}
        groups={groups}
        noClass="Toutes les classes"
        value={choice.classId}
        onChange={(classId) => onChoose({ classId })}
      />
      <label htmlFor={`${id}-category`} className="sr-only">
        Catégorie
      </label>
      <select
        id={`${id}-category`}
        value={choice.category}
        onChange={(event) => onChoose({ category: event.target.value as Choice['category'] })}
        className="h-10 rounded-md border bg-white px-3 text-sm"
      >
        <option value="">Toutes les catégories</option>
        {OBSERVATION_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {OBSERVATION_CATEGORY_LABELS[category]}
          </option>
        ))}
      </select>
    </div>
  );
}

function ObservationList({ observations }: { observations: Observation[] }) {
  const [opened, setOpened] = useState<{
    action: ObservationAction;
    observation: Observation;
  } | null>(null);
  const close = () => setOpened(null);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {observations.map((observation) => (
          <ObservationCard key={observation.id} observation={observation}>
            <StaffFooter
              observation={observation}
              onOpen={(action) => setOpened({ action, observation })}
            />
          </ObservationCard>
        ))}
      </div>
      {opened?.action === 'share' && (
        <ObservationSharing observation={opened.observation} onDone={close} onCancel={close} />
      )}
      {opened?.action === 'edit' && (
        <EditObservationModal observation={opened.observation} onClose={close} />
      )}
      {opened?.action === 'delete' && (
        <ObservationRemoval observation={opened.observation} onDone={close} onCancel={close} />
      )}
    </>
  );
}

function StaffFooter({
  observation: { title, visibleToParent, canChange },
  onOpen,
}: {
  observation: Observation;
  onOpen: (action: ObservationAction) => void;
}) {
  const actions: { action: ObservationAction; label: string }[] = [
    {
      action: 'share',
      label: visibleToParent ? 'Masquer aux parents' : 'Rendre visible aux parents',
    },
    { action: 'edit', label: 'Modifier' },
    { action: 'delete', label: 'Supprimer' },
  ];
  return (
    <>
      <p className="text-xs font-medium text-muted-foreground">
        {visibleToParent ? 'Visible par les parents' : "Réservée à l'équipe"}
      </p>
      {canChange && (
        <div className="flex flex-wrap gap-2">
          {actions.map(({ action, label }) => (
            <Button
              key={action}
              variant="outline"
              size="sm"
              aria-label={`${label} : ${title}`}
              onClick={() => onOpen(action)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
