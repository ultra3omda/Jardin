'use client';

import { Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { WaitingList } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import {
  DISCIPLINE_KEY,
  listDiscipline,
  type DisciplineIncident,
  type IncidentStatus,
} from '@/lib/api/discipline';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { IncidentDialog } from './incident-dialog';
import { IncidentNotes } from './incident-notes';
import { IncidentRemoval, IncidentResolution } from './incident-question';
import { IncidentTable, type IncidentAction } from './incident-table';

const PAGE_SIZE = 25;

interface Shown {
  status: IncidentStatus | '';
  page: number;
}

/** The incidents of the school; for a parent, those of their children. */
export default function DisciplinePage() {
  const t = useTranslations('discipline');
  const tField = useTranslations('fields');
  const { list } = useFormats();
  const role = useAuthStore((s) => s.user?.role);
  const isDirection = role === 'SCHOOL_ADMIN';
  const canReport = isDirection || role === 'TEACHER';
  const [{ status, page }, setShown] = useState<Shown>({ status: '', page: 1 });
  const [isReporting, setReporting] = useState(false);
  const { data, isLoading, refetch } = useResource([...DISCIPLINE_KEY, status, page], (token) =>
    listDiscipline(token, { status, page, pageSize: PAGE_SIZE }),
  );
  const counts = useLastKnown(data);
  const summary =
    counts &&
    `${list([
      t('openCount', { count: counts.openCount }),
      t('resolvedCount', { count: counts.resolvedCount }),
    ])}.`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={summary}
        actions={canReport && <Button onClick={() => setReporting(true)}>{t('report')}</Button>}
      />
      <FilterSelect
        label={tField('status')}
        value={status}
        all={tField('allStatuses')}
        options={{ OPEN: t('status.OPEN'), RESOLVED: t('status.RESOLVED') }}
        onChange={(chosen) => setShown({ status: chosen, page: 1 })}
      />
      <WaitingList isLoading={isLoading} cols={6}>
        {!data ? (
          <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
        ) : data.total === 0 ? (
          <NoIncident status={status} />
        ) : (
          <>
            {role === 'PARENT' ? (
              <IncidentNotes incidents={data.items} />
            ) : (
              <Incidents incidents={data.items} isDirection={isDirection} />
            )}
            <ListPagination
              page={page}
              pageSize={PAGE_SIZE}
              total={data.total}
              counted={t('count', { count: data.total })}
              onPage={(next) => setShown({ status, page: next })}
            />
          </>
        )}
      </WaitingList>
      {isReporting && <IncidentDialog onClose={() => setReporting(false)} />}
    </div>
  );
}

/** What was last read stays in view while something else is loading. */
function useLastKnown<T>(value: T | undefined): T | undefined {
  const [known, setKnown] = useState(value);
  if (value !== undefined && value !== known) setKnown(value);
  return value ?? known;
}

const NONE = { OPEN: 'noneOpen', RESOLVED: 'noneResolved', '': 'none' } as const;

function NoIncident({ status }: { status: IncidentStatus | '' }) {
  const t = useTranslations('discipline');
  return (
    <EmptyState
      icon={<Inbox className="h-8 w-8" aria-hidden="true" />}
      title={t(NONE[status])}
      description={t(status ? 'otherStatus' : 'noneText')}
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
