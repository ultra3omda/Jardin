'use client';

import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { listAudit, type AuditFilters } from '@/lib/api/admin-audit';
import { useFilteredList } from '@/lib/hooks/use-filtered-list';

import { AuditFilterBar } from './audit-filter-bar';
import { AuditTable } from './audit-table';

const EVERYTHING: AuditFilters = {
  action: '',
  actor: '',
  tenantId: '',
  from: '',
  to: '',
  includeDemo: '',
};

export default function AdminAuditPage() {
  const t = useTranslations('activityJournal');
  const [filters, setFilters] = useState(EVERYTHING);
  const { data, page, onPage, isStale, isError, refetch } = useFilteredList(
    ['admin', 'audit'],
    filters,
    listAudit,
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Journal d'audit"
        description="Ce qui a été fait sur la plateforme et dans toutes les écoles."
      />
      <AuditFilterBar
        filters={filters}
        onChange={(changed) => setFilters({ ...filters, ...changed })}
      />
      {!data && isError && (
        <ErrorRetry message="Impossible de charger le journal d'audit." onRetry={refetch} />
      )}
      {!data && !isError && <TableSkeleton rows={8} cols={6} />}
      {data && data.items.length === 0 && (
        <EmptyState
          icon={<History className="h-8 w-8" aria-hidden="true" />}
          title="Aucun événement"
          description="Rien ne correspond à ces filtres."
        />
      )}
      {data && data.items.length > 0 && (
        <div className={isStale ? 'space-y-4 opacity-60' : 'space-y-4'} aria-busy={isStale}>
          <AuditTable entries={data.items} />
          <ListPagination
            {...data}
            page={page}
            counted={t('eventCount', { count: data.total })}
            onPage={onPage}
          />
        </div>
      )}
    </div>
  );
}
