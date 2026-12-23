'use client';

import { Inbox } from 'lucide-react';
import { useState } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import {
  DISCIPLINE_KEY,
  listDiscipline,
  type DisciplineIncident,
  type IncidentPage,
  type IncidentStatus,
} from '@/lib/api/discipline';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { IncidentDialog } from './incident-dialog';
import { IncidentRemoval, IncidentResolution } from './incident-question';
import { IncidentTable, type IncidentAction } from './incident-table';

const PAGE_SIZE = 25;

const STATUSES: Record<IncidentStatus, string> = { OPEN: 'En cours', RESOLVED: 'Résolus' };

/** The incidents of the school; for a parent, those of their children. */
export default function DisciplinePage() {
  const role = useAuthStore((s) => s.user?.role);
  const isDirection = role === 'SCHOOL_ADMIN';
  const canReport = isDirection || role === 'TEACHER';
  const [status, setStatus] = useState<IncidentStatus | ''>('');
  const [page, setPage] = useState(1);
  const [isReporting, setReporting] = useState(false);
  const { data, isLoading, refetch } = useResource([...DISCIPLINE_KEY, status, page], (token) =>
    listDiscipline(token, { status, page, pageSize: PAGE_SIZE }),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discipline"
        description={data && summaryOf(data)}
        actions={
          canReport && <Button onClick={() => setReporting(true)}>Signaler un incident</Button>
        }
      />
      <FilterSelect
        label="Statut"
        value={status}
        all="Tous les statuts"
        options={STATUSES}
        onChange={(chosen) => {
          setStatus(chosen);
          setPage(1);
        }}
      />
      {isLoading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : !data ? (
        <ErrorRetry message="Impossible de charger les incidents." onRetry={refetch} />
      ) : data.total === 0 ? (
        <NoIncident status={status} />
      ) : (
        <>
          <Incidents incidents={data.items} isDirection={isDirection} />
          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            noun={data.total > 1 ? 'incidents' : 'incident'}
            onPage={setPage}
          />
        </>
      )}
      {isReporting && <IncidentDialog onClose={() => setReporting(false)} />}
    </div>
  );
}

function summaryOf({ openCount, resolvedCount }: IncidentPage): string {
  const open = `${openCount} incident${openCount > 1 ? 's' : ''} en cours`;
  return `${open}, ${resolvedCount} résolu${resolvedCount > 1 ? 's' : ''}.`;
}

function NoIncident({ status }: { status: IncidentStatus | '' }) {
  const kind = { OPEN: ' en cours', RESOLVED: ' résolu', '': '' }[status];
  return (
    <EmptyState
      icon={<Inbox className="h-8 w-8" aria-hidden="true" />}
      title={`Aucun incident${kind}`}
      description={
        status ? 'Choisissez un autre statut pour voir les autres.' : "Rien n'a été signalé."
      }
    />
  );
}

function Incidents({
  incidents,
  isDirection,
}: {
  incidents: DisciplineIncident[];
  isDirection: boolean;
}) {
  const [opened, setOpened] = useState<{
    action: IncidentAction;
    incident: DisciplineIncident;
  } | null>(null);
  const close = () => setOpened(null);

  return (
    <>
      <IncidentTable
        incidents={incidents}
        onOpen={isDirection ? (action, incident) => setOpened({ action, incident }) : undefined}
      />
      {opened?.action === 'edit' && <IncidentDialog incident={opened.incident} onClose={close} />}
      {opened?.action === 'resolve' && (
        <IncidentResolution incident={opened.incident} onDone={close} onCancel={close} />
      )}
      {opened?.action === 'delete' && (
        <IncidentRemoval incident={opened.incident} onDone={close} onCancel={close} />
      )}
    </>
  );
}
