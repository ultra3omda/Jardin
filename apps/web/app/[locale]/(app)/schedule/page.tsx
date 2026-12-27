'use client';

import { Suspense, useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ErrorRetry } from '@/components/ui/error-retry';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClasses } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { yearsOf, yearToShow } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { cn } from '@/lib/utils';

import { ClassWeek } from './class-week';
import { MyWeek } from './my-week';

/**
 * Teachers and staff see their own lessons; the direction, and a parent for the classes of
 * their children, choose a class. One school year at a time, the one in progress first.
 */
export default function SchedulePage() {
  const t = useSchoolTexts('schedule');
  const role = useAuthStore((s) => s.user?.role);
  const isOwnWeek = role === 'TEACHER' || role === 'STAFF';
  const currentYear = useCurrentSchoolYear();
  const { data: classes = [], isLoading, isError, refetch } = useClasses();
  const [chosenYear, setChosenYear] = useState<string | null>(null);
  const year = chosenYear ?? yearToShow(classes, currentYear);
  const years = yearsOf(classes, currentYear);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(isOwnWeek ? 'mine' : 'title')}
        description={t(isOwnWeek ? 'mineIntro' : 'intro')}
        actions={
          classes.length > 0 && (
            <YearSelect
              years={years}
              value={year}
              onChange={setChosenYear}
              className={cn(SELECT_CLASS, 'w-auto')}
            />
          )
        }
      />
      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : isOwnWeek ? (
        <MyWeek schoolYear={year} isCurrent={year === currentYear} />
      ) : (
        <Suspense>
          <ClassWeek
            classes={classes.filter(({ schoolYear }) => schoolYear === year)}
            isCurrent={year === currentYear}
          />
        </Suspense>
      )}
    </div>
  );
}
