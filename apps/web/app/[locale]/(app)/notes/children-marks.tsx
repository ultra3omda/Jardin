'use client';

import { GraduationCap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { GradeBadge } from '@/components/grades/grade-badge';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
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
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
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
  const { list, mark } = useFormats();
  const { studentId, childName, className, period, subjects, average } = child;
  const titleId = `marks-${studentId}`;
  const termName = period ? `${period.name} ${period.schoolYear}` : '';

  return (
    <section aria-labelledby={titleId} className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={titleId} className="font-semibold text-navy-900">
            {childName}
          </h2>
          <p className="text-sm text-muted-foreground">
            {list([className, termName].filter(Boolean))}
          </p>
        </div>
        {average !== null && (
          <p className="text-sm text-muted-foreground">
            {t('overall')} <GradeBadge value={average} />
          </p>
        )}
      </div>
      {subjects.length === 0 && (
        <p className="mt-3 text-sm text-ink-700">{t(period ? 'noneInTerm' : 'noTerm')}</p>
      )}
      <ul className="mt-2 divide-y divide-slate-100">
        {subjects.map(({ subjectId, subjectName, subjectEmoji, coefficient, grade, outOf }) => (
          <li key={subjectId} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="flex flex-wrap items-baseline gap-x-2 text-ink-900">
              <span>
                {subjectEmoji && <span aria-hidden="true">{subjectEmoji} </span>}
                {subjectName}
              </span>
              <span className="text-xs text-muted-foreground">
                {t('coefficient', { value: mark(coefficient) })}
              </span>
            </span>
            <GradeBadge value={grade} outOf={outOf} />
          </li>
        ))}
      </ul>
    </section>
  );
}
