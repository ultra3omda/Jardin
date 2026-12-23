import { View } from 'react-native';

import { Picker } from '@klasso/ui-mobile';
import { useMyClasses } from '@/lib/api/classes';
import type { EvaluationFilters } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useAuthStore } from '@/lib/auth/store';
import { useYearlyChoices } from '@/lib/grades/school-terms';

/** Short: each field is half as wide as the phone, under its own label. */
const EVERYTHING = { value: '', label: 'Toutes' };

interface EvaluationFilterBarProps {
  filters: EvaluationFilters;
  onChange: (filters: EvaluationFilters) => void;
}

/** Narrows the list to a class and a term. */
export function EvaluationFilterBar({ filters, onChange }: EvaluationFilterBarProps) {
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

  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Picker
          label="Classe"
          value={filters.classId ?? ''}
          onChange={chooseClass}
          options={[EVERYTHING, ...choices.ofClasses(classes)]}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Picker
          label="Période"
          value={filters.gradePeriodId ?? ''}
          onChange={(gradePeriodId) => onChange({ ...filters, gradePeriodId })}
          options={[EVERYTHING, ...choices.ofTerms(termsOf(filters.classId))]}
        />
      </View>
    </View>
  );
}
