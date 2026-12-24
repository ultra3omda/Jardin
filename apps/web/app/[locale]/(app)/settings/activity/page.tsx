'use client';

import { History } from 'lucide-react';
import { useState } from 'react';

import { SchoolOnly } from '@/components/admin/school-only';
import { ListPagination } from '@/components/crud/list-pagination';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { listActivity, type ActivityFilters } from '@/lib/api/school-activity';
import { useFilteredList } from '@/lib/hooks/use-filtered-list';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ActivityFilterBar } from './activity-filter-bar';
import { ActivityTable } from './activity-table';

const EVERYTHING: ActivityFilters = { personId: '', action: '', from: '', to: '' };

/** Settings › Journal d'activité: who did what at the school, for its director. */
export default function ActivityPage() {
  const t = useSchoolTexts('activityJournal');
  return (
    <SchoolOnly title={t('title')}>
      <Activity />
    </SchoolOnly>
  );
}

function Activity() {
  const t = useSchoolTexts('activityJournal');
  const [filters, setFilters] = useState(EVERYTHING);
  const { data, asked, page, onPage, isStale, isError, refetch } = useFilteredList(
    ['school-activity'],
    filters,
    listActivity,
  );
  const clear = () => setFilters(EVERYTHING);

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      <ActivityFilterBar
        filters={filters}
        onChange={(changed) => setFilters({ ...filters, ...changed })}
        onClear={hasFilter(filters) ? clear : undefined}
      />
      {!data && isError && <ErrorRetry message={t('notLoaded')} onRetry={refetch} />}
      {!data && !isError && <TableSkeleton rows={8} cols={5} />}
      {data && data.items.length === 0 && <NothingToShow isFiltered={hasFilter(asked)} />}
      {data && data.items.length > 0 && (
        <div className={isStale ? 'space-y-4 opacity-60' : 'space-y-4'} aria-busy={isStale}>
          <ActivityTable activity={data} />
          <ListPagination
            {...data}
            page={page}
            counted={t('actionCount', { count: data.total })}
            onPage={onPage}
          />
        </div>
      )}
    </div>
  );
}

const hasFilter = (filters: ActivityFilters) => Object.values(filters).some(Boolean);

function NothingToShow({ isFiltered }: { isFiltered: boolean }) {
  const t = useSchoolTexts('activityJournal');
  return (
    <EmptyState
      icon={<History className="h-8 w-8" aria-hidden="true" />}
      title={isFiltered ? t('noResult') : t('none')}
      description={isFiltered ? t('nothingMatches') : t('noneHow')}
    />
  );
}
