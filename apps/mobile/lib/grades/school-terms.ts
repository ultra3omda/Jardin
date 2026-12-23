import { currentSchoolYear, DEFAULT_TIME_ZONE } from '@ecole-saas/shared';
import type { PickerOption } from '@klasso/ui-mobile';

import type { ClassSummary } from '@/lib/api/classes';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { useAuthStore } from '@/lib/auth/store';

const useSchoolTimeZone = () => useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;

/** Classes and terms carry the same names every year: those of another year say which one. */
function yearly(name: string, schoolYear: string | undefined, thisYear: string): string {
  return schoolYear && schoolYear !== thisYear ? `${name} (${schoolYear})` : name;
}

/** Classes and terms as choices of a `Picker`. */
export function useYearlyChoices() {
  const thisYear = currentSchoolYear(useSchoolTimeZone());
  return {
    ofClasses: (classes: ClassSummary[]): PickerOption[] =>
      classes.map(({ id, name, level, schoolYear }) => ({
        value: id,
        label: yearly(name, schoolYear, thisYear),
        hint: level,
      })),
    ofTerms: (terms: GradePeriod[]): PickerOption[] =>
      terms.map(({ id, name, schoolYear }) => ({
        value: id,
        label: yearly(name, schoolYear, thisYear),
      })),
  };
}

/** A day of the school calendar (an evaluation, the limits of a term) as it was entered. */
export function dayText(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
}
