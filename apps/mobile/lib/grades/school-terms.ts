import { currentPeriod, currentSchoolYear, DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import type { PickerOption } from '@klasso/ui-mobile';

import type { ClassSummary } from '@/lib/api/classes';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { formatDay } from '@/lib/api/school-day';
import { useAuthStore } from '@/lib/auth/store';

const useSchoolTimeZone = () => useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;

/** Today (YYYY-MM-DD) where the school is, whatever the clock of this phone. */
export function useSchoolToday(): string {
  return isoDateIn(useSchoolTimeZone());
}

/** The term a new evaluation goes in: the one that runs, or the next one once it is closed. */
export function termForNewTest(terms: GradePeriod[], today: string): GradePeriod | null {
  const running = currentPeriod(terms, today);
  if (!running?.isClosed) return running;
  const next = terms.filter((term) => !term.isClosed && term.startDate > running.startDate);
  return currentPeriod(next, today);
}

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
  return formatDay(isoDate);
}
