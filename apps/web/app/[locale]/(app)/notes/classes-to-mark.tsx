'use client';

import { schoolYearOf } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ClassSign } from '@/components/classes/class-sign';
import { FormField } from '@/components/crud/form-page';
import { SelectBox } from '@/components/grades/select-box';
import { Surface } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { useGradedClasses } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolToday } from '@/lib/grades/school-terms';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

const GRID = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3';

/** For the school: the classes a person enters marks for, one year at a time. */
export function ClassesToMark(): JSX.Element {
  const t = useTranslations('marks');
  const tClasses = useSchoolTexts('classes');
  const tField = useTranslations('fields');
  const { list } = useFormats();
  const { data, isError, refetch } = useGradedClasses();
  const [chosenYear, setChosenYear] = useState<string>();
  const thisYear = schoolYearOf(useSchoolToday());
  const classes = data?.items ?? [];
  // The latest year comes first.
  const years = [...new Set(classes.map(({ schoolYear }) => schoolYear))];
  const year = chosenYear ?? (years.includes(thisYear) ? thisYear : years[0]);

  return (
    <div className="space-y-6">
      <PageHeader title={t('entry')} description={t('entryIntro')} />
      {years.length > 1 && (
        <div className="sm:max-w-xs">
          <FormField label={tField('schoolYear')}>
            <SelectBox value={year} onChange={(e) => setChosenYear(e.target.value)}>
              {years.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectBox>
          </FormField>
        </div>
      )}
      {!data && isError && <ErrorRetry message={tClasses('notLoaded')} onRetry={refetch} />}
      {!data && !isError && <Loading />}
      {data && years.length === 0 && <NoClass />}
      <div className={GRID}>
        {classes
          .filter(({ schoolYear }) => schoolYear === year)
          .map(({ id, name, level, schoolYear }) => (
            <Surface key={id} asChild interactive>
              <Link href={`/classes/${id}/grades` as never} className="flex items-center gap-3">
                <ClassSign level={level} />
                <span className="min-w-0">
                  <span className="block break-words text-lg font-semibold leading-6 text-foreground">
                    {name}
                  </span>
                  <span className="mt-1 block text-sm tabular-nums text-muted-foreground">
                    {/* Apart, so that an Arabic level does not turn the two years round. */}
                    {list([level, ''])}
                    <bdi>{schoolYear}</bdi>
                  </span>
                </span>
              </Link>
            </Surface>
          ))}
      </div>
    </div>
  );
}

function Loading(): JSX.Element {
  const t = useTranslations('classes');
  return (
    <div role="status" aria-busy="true" aria-label={t('loading')} className={GRID}>
      <Skeleton className="h-28 w-full rounded-lg" />
      <Skeleton className="h-28 w-full rounded-lg" />
    </div>
  );
}

function NoClass(): JSX.Element {
  const t = useTranslations('marks');
  const tClasses = useSchoolTexts('classes');
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  return (
    <EmptyState
      illustration="aucun-groupe"
      title={tClasses('none')}
      description={t(isTeacher ? 'noClassForTeacher' : 'noClassForDirection')}
    />
  );
}
