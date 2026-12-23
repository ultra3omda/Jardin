'use client';

import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { formatDay } from '@/lib/api/classroom';
import { listJournal, type DailyLog } from '@/lib/api/journal';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { JournalCard } from './journal-card';

/** About a month of days at the nursery for one child. */
const PAGE_SIZE = 20;

/** The entries come from the latest day to the oldest. */
function byDay(entries: DailyLog[]): [day: string, entries: DailyLog[]][] {
  const days = [...new Set(entries.map((entry) => entry.date))];
  return days.map((day) => [day, entries.filter((entry) => entry.date === day)]);
}

/** Read-only view for parents: the last days of their children. */
export function FamilyJournal() {
  const t = useTranslations('journal');
  const userId = useAuthStore((s) => s.user?.id);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useResource(
    ['journal', 'my-children', userId, page],
    (token) => listJournal(token, { page, pageSize: PAGE_SIZE }),
  );
  const entries = data?.items ?? [];

  return (
    <ResourceListPage
      title="Journal quotidien"
      description="Repas, sieste, activités et photos : les journées de vos enfants."
      isLoading={isLoading}
      isError={isError && !data}
      isEmpty={entries.length === 0}
      onRetry={refetch}
      errorMessage="Impossible de charger le journal."
      emptyIcon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      emptyTitle="Le journal est encore vide"
      emptyDescription="Ce que l'équipe note sur les journées de vos enfants apparaîtra ici."
      skeletonCols={3}
    >
      <div className="space-y-8">
        {byDay(entries).map(([day, ofDay]) => (
          <section key={day}>
            <h2 className="mb-3 text-base font-semibold text-navy-900">{formatDay(day, 'full')}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ofDay.map((entry) => (
                <JournalCard key={entry.id} entry={entry} />
              ))}
            </div>
          </section>
        ))}
        <ListPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={data?.total ?? 0}
          counted={t('count', { count: data?.total ?? 0 })}
          onPage={setPage}
        />
      </div>
    </ResourceListPage>
  );
}
