'use client';

import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { WrittenText } from '@/components/ui/written-text';
import { getMyChildrenAttendance, HISTORY_PAGE_SIZE } from '@/lib/api/attendance';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';

/** Read-only view for parents: what was recorded for their children. */
export function ParentAttendance() {
  const t = useTranslations('rollCall');
  const tField = useTranslations('fields');
  const { day } = useFormats();
  const userId = useAuthStore((s) => s.user?.id);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useResource(
    ['attendance', 'my-children', userId, page],
    (token) => getMyChildrenAttendance(token, page),
  );
  const days = data?.items ?? [];

  return (
    <ResourceListPage
      title={t('family.title')}
      description={t('family.intro')}
      isLoading={isLoading}
      isError={isError}
      isEmpty={days.length === 0}
      onRetry={refetch}
      errorMessage={t('family.notLoaded')}
      emptyIcon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
      emptyTitle={t('family.empty')}
      emptyDescription={t('family.emptyHint')}
      skeletonCols={3}
    >
      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
              <th scope="col" className="px-4 py-3">
                {tField('child')}
              </th>
              <th scope="col" className="px-4 py-3">
                {tField('date')}
              </th>
              <th scope="col" className="px-4 py-3">
                {tField('status')}
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ studentId, studentName, date, status, notes }) => (
              <tr key={`${studentId}-${date}`} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{studentName}</td>
                <td className="px-4 py-3 text-muted-foreground">{day(date)}</td>
                <td className="px-4 py-3">
                  <AttendanceStatusBadge status={status} />
                  {notes && (
                    <WrittenText className="mt-1 text-xs text-muted-foreground">
                      {notes}
                    </WrittenText>
                  )}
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
