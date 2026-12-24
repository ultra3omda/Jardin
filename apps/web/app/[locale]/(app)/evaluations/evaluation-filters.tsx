'use client';

import { useTranslations } from 'next-intl';

import { FormField } from '@/components/crud/form-page';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { useGradedClasses, type EvaluationFilters } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useSubjects } from '@/lib/api/subjects';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface EvaluationFilterBarProps {
  filters: EvaluationFilters;
  onChange: (filters: EvaluationFilters) => void;
}

/** Class, term and subject. The list restarts at its first page when one of them changes. */
export function EvaluationFilterBar({ filters, onChange }: EvaluationFilterBarProps): JSX.Element {
  const tField = useSchoolTexts('fields');
  const tStudents = useSchoolTexts('students');
  const tTerms = useTranslations('terms');
  const classes = useGradedClasses().data?.items ?? [];
  const periods = useGradePeriods().data?.items ?? [];
  const subjects = useSubjects().data?.items ?? [];
  const yearOf = (classId?: string) => classes.find(({ id }) => id === classId)?.schoolYear;
  const termsOf = (classId?: string) => {
    const year = yearOf(classId);
    return year ? periods.filter(({ schoolYear }) => schoolYear === year) : periods;
  };
  const change = (part: EvaluationFilters) => onChange({ ...filters, ...part, page: 1 });
  const chooseClass = (classId: string) => {
    // A term of another year than the class would leave the list empty.
    const keepsTerm = termsOf(classId).some(({ id }) => id === filters.gradePeriodId);
    change({ classId, gradePeriodId: keepsTerm ? filters.gradePeriodId : '' });
  };

  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:max-w-3xl">
      <FormField label={tField('class')}>
        <SelectBox value={filters.classId ?? ''} onChange={(e) => chooseClass(e.target.value)}>
          <option value="">{tStudents('allClasses')}</option>
          <OptionsByYear items={classes} />
        </SelectBox>
      </FormField>
      <FormField label={tField('term')}>
        <SelectBox
          value={filters.gradePeriodId ?? ''}
          onChange={(e) => change({ gradePeriodId: e.target.value })}
        >
          <option value="">{tTerms('all')}</option>
          <OptionsByYear items={termsOf(filters.classId)} />
        </SelectBox>
      </FormField>
      <FormField label={tField('subject')}>
        <SelectBox
          value={filters.subjectId ?? ''}
          onChange={(e) => change({ subjectId: e.target.value })}
        >
          <option value="">{tField('allSubjects')}</option>
          {subjects.map(({ id, name, emoji }) => (
            <option key={id} value={id}>
              {emoji ? `${emoji} ${name}` : name}
            </option>
          ))}
        </SelectBox>
      </FormField>
    </div>
  );
}
