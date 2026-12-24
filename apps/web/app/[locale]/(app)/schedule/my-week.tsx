'use client';

import { CalendarDays } from 'lucide-react';

import { TimetableGrid } from '@/components/classes/timetable-grid';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { getMySchedule } from '@/lib/api/classes';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** The lessons the person gives, in all their classes together. */
export function MyWeek({ schoolYear }: { schoolYear: string }) {
  const t = useSchoolTexts('schedule');
  const { data, isError, refetch } = useResource(['classes', 'my-schedule', schoolYear], (token) =>
    getMySchedule(token, schoolYear),
  );
  if (isError) return <ErrorRetry message={t('notLoaded')} onRetry={refetch} />;
  if (!data) return <TableSkeleton rows={6} cols={6} />;
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-8 w-8" aria-hidden="true" />}
        title={t('noLesson')}
        description={t('noneMineIn', { year: schoolYear })}
      />
    );
  }
  return <TimetableGrid lessons={data.items} detailOf={({ className }) => className} />;
}
