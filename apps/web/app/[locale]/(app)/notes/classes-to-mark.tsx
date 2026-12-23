'use client';

import { schoolYearOf } from '@ecole-saas/shared';
import { BookOpen } from 'lucide-react';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { SelectBox } from '@/components/grades/select-box';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { useGradedClasses } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolToday } from '@/lib/grades/school-terms';

/** For the school: the classes a person enters marks for, one year at a time. */
export function ClassesToMark(): JSX.Element {
  const { data, isError, refetch } = useGradedClasses();
  const [chosenYear, setChosenYear] = useState<string>();
  const thisYear = schoolYearOf(useSchoolToday());
  const classes = data?.items ?? [];
  // The latest year comes first.
  const years = [...new Set(classes.map(({ schoolYear }) => schoolYear))];
  const year = chosenYear ?? (years.includes(thisYear) ? thisYear : years[0]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saisie des notes"
        description="Choisissez une classe pour saisir ou consulter ses notes."
      />
      {years.length > 1 && (
        <div className="sm:max-w-xs">
          <FormField label="Année scolaire">
            <SelectBox value={year} onChange={(e) => setChosenYear(e.target.value)}>
              {years.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectBox>
          </FormField>
        </div>
      )}
      {!data && isError && (
        <ErrorRetry message="Impossible de charger les classes." onRetry={refetch} />
      )}
      {!data && !isError && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Chargement des classes"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      )}
      {data && years.length === 0 && <NoClass />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {classes
          .filter(({ schoolYear }) => schoolYear === year)
          .map(({ id, name, level, schoolYear }) => (
            <Link
              key={id}
              href={`/classes/${id}/grades` as never}
              className="rounded-xl border bg-white p-5 shadow-sm transition hover:border-ambre-300 hover:shadow-md"
            >
              <p className="font-semibold text-navy-900">{name}</p>
              <p className="text-sm text-muted-foreground">{level}</p>
              <p className="mt-1 text-xs text-muted-foreground">{schoolYear}</p>
            </Link>
          ))}
      </div>
    </div>
  );
}

function NoClass(): JSX.Element {
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  return (
    <EmptyState
      icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      title="Aucune classe"
      description={
        isTeacher
          ? 'La direction ne vous a pas encore confié de classe.'
          : 'Créez une classe pour commencer la saisie des notes.'
      }
    />
  );
}
