'use client';

import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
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
      isEmpty={data?.total === 0}
      onRetry={refetch}
      errorMessage={t('family.notLoaded')}
      emptyIcon={<CalendarCheck className="h-8 w-8" aria-hidden="true" />}
      emptyTitle={t('family.empty')}
      emptyDescription={t('family.emptyHint')}
      skeletonCols={3}
    >
      <Table label={t('title')}>
        <TableHead>
          <Th>{tField('child')}</Th>
          <Th>{tField('date')}</Th>
          <Th>{tField('status')}</Th>
        </TableHead>
        <TableBody>
          {days.map(({ studentId, studentName, date, status, notes }) => (
            <Tr key={`${studentId}-${date}`}>
              <Td className="font-medium">{studentName}</Td>
              <Td className="whitespace-nowrap tabular-nums text-muted-foreground">{day(date)}</Td>
              <Td className="py-2">
                <AttendanceStatusBadge status={status} />
                {notes && (
                  <WrittenText className="mt-1 text-sm text-muted-foreground">{notes}</WrittenText>
                )}
              </Td>
            </Tr>
          ))}
        </TableBody>
      </Table>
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
