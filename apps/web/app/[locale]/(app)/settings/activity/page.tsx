'use client';

import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SchoolOnly } from '@/components/admin/school-only';
import { ListPagination } from '@/components/crud/list-pagination';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { listActivity, type ActivityFilters } from '@/lib/api/school-activity';
import { useFilteredList } from '@/lib/hooks/use-filtered-list';

import { ActivityFilterBar } from './activity-filter-bar';
import { ActivityTable } from './activity-table';

const TITLE = "Journal d'activité";
const EVERYTHING: ActivityFilters = { personId: '', action: '', from: '', to: '' };

/** Settings › Journal d'activité: who did what at the school, for its director. */
export default function ActivityPage() {
  return (
    <SchoolOnly title={TITLE}>
      <Activity />
    </SchoolOnly>
  );
}

function Activity() {
  const t = useTranslations('activityJournal');
  const [filters, setFilters] = useState(EVERYTHING);
  const { data, asked, page, onPage, isStale, isError, refetch } = useFilteredList(
    ['school-activity'],
    filters,
    listActivity,
  );
  const clear = () => setFilters(EVERYTHING);

  return (
    <div className="space-y-6">
      <PageHeader
        title={TITLE}
        description="Qui a fait quoi dans votre école : ajouts, corrections, suppressions et connexions."
      />
      <ActivityFilterBar
        filters={filters}
        onChange={(changed) => setFilters({ ...filters, ...changed })}
        onClear={hasFilter(filters) ? clear : undefined}
      />
      {!data && isError && (
        <ErrorRetry message="Impossible de charger le journal d'activité." onRetry={refetch} />
      )}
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
  return (
    <EmptyState
      icon={<History className="h-8 w-8" aria-hidden="true" />}
      title={isFiltered ? 'Aucun résultat' : 'Aucune activité'}
      description={
        isFiltered
          ? "Rien ne correspond à ces filtres. Changez de personne, d'action ou de dates."
          : 'Ce que votre équipe et les parents font dans Klasso apparaîtra ici.'
      }
    />
  );
}
