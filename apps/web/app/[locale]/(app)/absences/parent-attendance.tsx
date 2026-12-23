'use client';

import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { getMyChildrenAttendance, HISTORY_PAGE_SIZE } from '@/lib/api/attendance';
import { formatDay } from '@/lib/api/classroom';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

/** Read-only view for parents: what was recorded for their children. */
export function ParentAttendance() {
  const t = useTranslations('rollCall');
  const userId = useAuthStore((s) => s.user?.id);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useResource(
    ['attendance', 'my-children', userId, page],
    (token) => getMyChildrenAttendance(token, page),
  );
  const days = data?.items ?? [];

  return (
    <ResourceListPage
      title="Présences de mes enfants"
      description="Suivez les présences et absences de vos enfants."
      isLoading={isLoading}
      isError={isError}
      isEmpty={days.length === 0}
      onRetry={refetch}
      errorMessage="Impossible de charger les présences."
      emptyIcon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
      emptyTitle="Aucun relevé de présence"
      emptyDescription="Les présences de vos enfants apparaîtront ici."
      skeletonCols={3}
    >
      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
              <th scope="col" className="px-4 py-3">
                Enfant
              </th>
              <th scope="col" className="px-4 py-3">
                Date
              </th>
              <th scope="col" className="px-4 py-3">
                Statut
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ studentId, studentName, date, status, notes }) => (
              <tr key={`${studentId}-${date}`} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{studentName}</td>
                <td className="px-4 py-3 text-muted-foreground">{formatDay(date)}</td>
                <td className="px-4 py-3">
                  <AttendanceStatusBadge status={status} />
                  {notes && <p className="mt-1 text-xs text-muted-foreground">{notes}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ListPagination
        page={page}
        pageSize={HISTORY_PAGE_SIZE}
        total={data?.total ?? 0}
        counted={t('count', { count: data?.total ?? 0 })}
        onPage={setPage}
      />
    </ResourceListPage>
  );
}
