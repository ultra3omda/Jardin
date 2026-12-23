'use client';

import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClasses } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { yearsOf, yearToShow } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';

import { ClassWeek } from './class-week';
import { MyWeek } from './my-week';

/**
 * Teachers and staff see their own lessons; the direction, and a parent for the classes of
 * their children, choose a class. One school year at a time, the one in progress first.
 */
export default function SchedulePage() {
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
        title={isOwnWeek ? 'Mon emploi du temps' : 'Emploi du temps'}
        description={
          isOwnWeek ? 'Vos cours, toutes classes confondues.' : 'La semaine de chaque classe.'
        }
        actions={
          classes.length > 0 && <YearSelect years={years} value={year} onChange={setChosenYear} />
        }
      />
      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : isError ? (
        <ErrorRetry message="Impossible de charger l’emploi du temps." onRetry={refetch} />
      ) : isOwnWeek ? (
        <MyWeek schoolYear={year} />
      ) : (
        <ClassWeek classes={classes.filter(({ schoolYear }) => schoolYear === year)} />
      )}
    </div>
  );
}
