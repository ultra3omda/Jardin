'use client';

import { Inbox } from 'lucide-react';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { SearchField } from '@/components/crud/search-field';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { listActivities, type Activity } from '@/lib/api/activities';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { ActivityDialog } from './activity-dialog';
import { ActivityList, type ActivityAction } from './activity-list';
import { ActivityRemoval } from './activity-removal';
import { ActivityReportModal } from './activity-report-modal';
import { ManageParticipantsModal } from './manage-participants-modal';
import { ReportReader } from './report-reader';

const PAGE_SIZE = 48;

interface Opened {
  action: ActivityAction;
  activity: Activity;
}

export default function ActivitiesPage() {
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isCreating, setCreating] = useState(false);
  const [opened, setOpened] = useState<Opened | null>(null);
  const { data, isLoading, refetch } = useResource(['activities', search, page], (token) =>
    listActivities(token, { search, page, pageSize: PAGE_SIZE }),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activités périscolaires"
        description={
          canWrite
            ? "Catalogue des activités proposées par l'établissement."
            : 'Les activités de vos enfants, et ce qui en a été raconté.'
        }
        actions={
          canWrite && <Button onClick={() => setCreating(true)}>Ajouter une activité</Button>
        }
      />
      <SearchField
        label="Rechercher une activité"
        onSearch={(text) => {
          setSearch(text);
          setPage(1);
        }}
      />
      {isLoading ? (
        <TableSkeleton rows={5} cols={3} />
      ) : !data ? (
        <ErrorRetry message="Impossible de charger les activités." onRetry={refetch} />
      ) : data.total === 0 ? (
        <NoActivity search={search} />
      ) : (
        <>
          <ActivityList
            activities={data.items}
            canWrite={canWrite}
            onOpen={(action, activity) => setOpened({ action, activity })}
          />
          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            noun={data.total > 1 ? 'activités' : 'activité'}
            onPage={setPage}
          />
        </>
      )}
      {isCreating && <ActivityDialog onClose={() => setCreating(false)} />}
      {opened && (
        <OpenedActivity
          {...opened}
          onClose={() => setOpened(null)}
          // The page may have held this activity only.
          onRemoved={() => setPage(1)}
        />
      )}
    </div>
  );
}

function NoActivity({ search }: { search: string }) {
  return (
    <EmptyState
      icon={<Inbox className="h-8 w-8" aria-hidden="true" />}
      title={search ? `Aucune activité pour « ${search} »` : 'Aucune activité'}
      description={
        search
          ? "Vérifiez l'orthographe, ou effacez la recherche pour tout revoir."
          : 'Les activités périscolaires apparaîtront ici.'
      }
    />
  );
}

function OpenedActivity({
  action,
  activity,
  onClose,
  onRemoved,
}: Opened & { onClose: () => void; onRemoved: () => void }) {
  if (action === 'edit') return <ActivityDialog activity={activity} onClose={onClose} />;
  if (action === 'participants') {
    return <ManageParticipantsModal activity={activity} onClose={onClose} />;
  }
  if (action === 'report') return <ActivityReportModal activity={activity} onClose={onClose} />;
  if (action === 'delete') {
    return (
      <ActivityRemoval
        activity={activity}
        onDone={() => {
          onClose();
          onRemoved();
        }}
        onCancel={onClose}
      />
    );
  }
  return (
    activity.report && (
      <ReportReader activity={activity} report={activity.report} onClose={onClose} />
    )
  );
}
