'use client';

import { GraduationCap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { GradeInInk } from '@/components/grades/grade-in-ink';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { Surface } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useMyGrades, type ChildGrades } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useSchoolToday } from '@/lib/grades/school-terms';
import { useLastKnown } from '@/lib/grades/use-last-known';
import { useFormats } from '@/lib/i18n/use-formats';

/** For a parent: the averages of each child by subject, for a term. */
export function ChildrenMarks(): JSX.Element {
  const t = useTranslations('marks');
  const tField = useTranslations('fields');
  const [periodId, setPeriodId] = useState<string>();
  const { data: children, isError, refetch } = useMyGrades(periodId);
  const known = useLastKnown(children);
  const shownId = periodId ?? known?.[0]?.period?.id;
  const today = useSchoolToday();
  const terms = (useGradePeriods().data?.items ?? []).filter(
    ({ id, startDate }) => id === shownId || startDate.slice(0, today.length) <= today,
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t('ofChildren')} description={t('familyIntro')} />
      {terms.length > 0 && (
        <div className="sm:max-w-xs">
          <FormField label={tField('term')}>
            <SelectBox value={shownId ?? ''} onChange={(e) => setPeriodId(e.target.value)}>
              <OptionsByYear items={terms} />
            </SelectBox>
          </FormField>
        </div>
      )}
      {children ? (
        <Children marks={children} />
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <div role="status" aria-busy="true" aria-label={t('loading')} className="space-y-4">
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}

function Children({ marks }: { marks: ChildGrades[] }): JSX.Element {
  const t = useTranslations('children');
  if (marks.length > 0) {
    return (
      <div className="space-y-4">
        {marks.map((child) => (
          <ChildMarks key={child.studentId} child={child} />
        ))}
      </div>
    );
  }
  return (
    <EmptyState
      icon={<GraduationCap className="h-8 w-8" aria-hidden="true" />}
      title={t('none')}
      description={t('noneText')}
    />
  );
}

function ChildMarks({ child }: { child: ChildGrades }): JSX.Element {
  const t = useTranslations('marks');
  const { mark } = useFormats();
  const { studentId, period, subjects } = child;
  const titleId = `marks-${studentId}`;

  return (
    <Surface asChild>
      <section aria-labelledby={titleId}>
        <ChildHeading child={child} titleId={titleId} />
        {subjects.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            {t(period ? 'noneInTerm' : 'noTerm')}
          </p>
        )}
        <ul className="mt-2 divide-y divide-hairline">
          {subjects.map(({ subjectId, subjectName, subjectEmoji, coefficient, grade, outOf }) => (
            <li key={subjectId} className="flex min-h-11 items-center justify-between gap-3 py-2">
              <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-foreground">
                <span>
                  {subjectEmoji && <span aria-hidden="true">{subjectEmoji} </span>}
                  {subjectName}
                </span>
                <span className="text-muted-foreground">
                  {t('coefficient', { value: mark(coefficient) })}
                </span>
              </span>
              <GradeInInk value={grade} outOf={outOf} />
            </li>
          ))}
        </ul>
      </section>
    </Surface>
  );
}

/** Who the marks are of, from which term, and the overall average at the end of the line. */
function ChildHeading({ child, titleId }: { child: ChildGrades; titleId: string }): JSX.Element {
  const t = useTranslations('marks');
  const { list } = useFormats();
  const { childName, className, period, average } = child;
  const termName = period ? `${period.name} ${period.schoolYear}` : '';
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 id={titleId} className="text-base font-semibold leading-6 text-foreground">
          {childName}
        </h2>
        <p className="text-sm text-muted-foreground">
          {list([className, termName].filter(Boolean))}
        </p>
      </div>
      {average !== null && (
        <p className="text-sm text-muted-foreground">
          {t('overall')} <GradeInInk value={average} className="text-base" />
        </p>
      )}
    </div>
  );
}
