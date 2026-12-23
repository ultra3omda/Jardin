import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Picker } from '@klasso/ui-mobile';
import { useMyClasses } from '@/lib/api/classes';
import type { EvaluationFilters } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useAuthStore } from '@/lib/auth/store';
import { useYearlyChoices } from '@/lib/grades/school-terms';

interface EvaluationFilterBarProps {
  filters: EvaluationFilters;
  onChange: (filters: EvaluationFilters) => void;
}

/** Narrows the list to a class and a term. */
export function EvaluationFilterBar({ filters, onChange }: EvaluationFilterBarProps) {
  const { t } = useTranslation();
  const isTeacher = useAuthStore((s) => s.user?.role === 'TEACHER');
  const classes = useMyClasses(isTeacher).data ?? [];
  const periods = useGradePeriods().data?.items ?? [];
  const choices = useYearlyChoices();
  const termsOf = (classId?: string) => {
    const year = classes.find(({ id }) => id === classId)?.schoolYear;
    return year ? periods.filter(({ schoolYear }) => schoolYear === year) : periods;
  };
  const chooseClass = (classId: string) => {
    // A term of another year than the class would leave the list empty.
    const keepsTerm = termsOf(classId).some(({ id }) => id === filters.gradePeriodId);
    onChange({ classId, gradePeriodId: keepsTerm ? filters.gradePeriodId : '' });
  };

  // Short: each field is half as wide as the phone, under its own label.
  const everything = { value: '', label: t('fields.all') };
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Picker
          label={t('fields.class')}
          value={filters.classId ?? ''}
          onChange={chooseClass}
          options={[everything, ...choices.ofClasses(classes)]}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Picker
          label={t('fields.term')}
          value={filters.gradePeriodId ?? ''}
          onChange={(gradePeriodId) => onChange({ ...filters, gradePeriodId })}
          options={[everything, ...choices.ofTerms(termsOf(filters.classId))]}
        />
      </View>
    </View>
  );
}
