'use client';

import { Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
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
  const t = useTranslations('activities');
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
        title={t('title')}
        description={t(role === 'PARENT' ? 'familyIntro' : 'intro')}
        actions={canWrite && <Button onClick={() => setCreating(true)}>{t('new')}</Button>}
      />
      <SearchField
        label={t('search')}
        onSearch={(text) => {
          setSearch(text);
          setPage(1);
        }}
      />
      {isLoading ? (
        <TableSkeleton rows={5} cols={3} />
      ) : !data ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : data.total === 0 ? (
        <NoActivity
          search={search}
          hint={canWrite ? 'createFirst' : role === 'PARENT' ? 'noneForParents' : 'noneForStaff'}
        />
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
            counted={t('count', { count: data.total })}
            onPage={setPage}
          />
        </>
      )}
      {isCreating && <ActivityDialog onClose={() => setCreating(false)} />}
      {opened && <OpenedActivity {...opened} onClose={() => setOpened(null)} />}
    </div>
  );
}

interface NoActivityProps {
  search: string;
  /** What to say when nothing was looked for. */
  hint: 'createFirst' | 'noneForParents' | 'noneForStaff';
}

function NoActivity({ search, hint }: NoActivityProps) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  if (search) {
    return (
      <EmptyState
        icon={<Inbox className="h-8 w-8" aria-hidden="true" />}
        title={t('noneNamed', { text: search })}
        description={tCommon('clearToSeeAll')}
      />
    );
  }
  return (
    <EmptyState
      icon={<Inbox className="h-8 w-8" aria-hidden="true" />}
      title={t('none')}
      description={t(hint)}
    />
  );
}

function OpenedActivity({ action, activity, onClose }: Opened & { onClose: () => void }) {
  if (action === 'edit') return <ActivityDialog activity={activity} onClose={onClose} />;
  if (action === 'participants') {
    return <ManageParticipantsModal activity={activity} onClose={onClose} />;
  }
  if (action === 'report') return <ActivityReportModal activity={activity} onClose={onClose} />;
  if (action === 'delete') {
    return <ActivityRemoval activity={activity} onDone={onClose} onCancel={onClose} />;
  }
  return (
    activity.report && (
      <ReportReader activity={activity} report={activity.report} onClose={onClose} />
    )
  );
}
