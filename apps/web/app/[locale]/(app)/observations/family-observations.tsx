'use client';

import { Eye } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { listObservations, OBSERVATIONS_KEY } from '@/lib/api/observations';
import { useResource } from '@/lib/hooks/use-resource';
import { ObservationCard } from './observation-card';

const PAGE_SIZE = 20;

/** Read-only view for parents: what the educators noticed and shared about their children. */
export function FamilyObservations() {
  const t = useTranslations('observations');
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useResource(
    [...OBSERVATIONS_KEY, 'my-children', page],
    (token) => listObservations(token, { page, pageSize: PAGE_SIZE }),
  );
  const { items = [], total = 0 } = data ?? {};

  return (
    <ResourceListPage
      title="Observations"
      description="Ce que l'équipe remarque dans le développement de vos enfants."
      isLoading={isLoading}
      isError={isError && !data}
      isEmpty={total === 0}
      onRetry={refetch}
      errorMessage="Impossible de charger les observations."
      emptyIcon={<Eye className="h-8 w-8" aria-hidden="true" />}
      emptyTitle="Aucune observation"
      emptyDescription="Celles que l'équipe partage avec vous apparaîtront ici."
      skeletonCols={3}
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((observation) => (
            <ObservationCard key={observation.id} observation={observation} />
          ))}
        </div>
        <ListPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          counted={t('count', { count: total })}
          onPage={setPage}
        />
      </div>
    </ResourceListPage>
  );
}
