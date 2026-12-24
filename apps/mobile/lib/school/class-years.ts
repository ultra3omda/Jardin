import { currentSchoolYear } from '@ecole-saas/shared';
import { useState } from 'react';

import type { ClassSummary } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/store';

/** Years are written `2026-2027`, so they compare as text. */
type ClassOfYear = Pick<ClassSummary, 'schoolYear'>;

/** The school year in progress today, in the time zone of the school. */
export function useCurrentSchoolYear(): string {
  return currentSchoolYear(useAuthStore((s) => s.tenant?.timezone));
}

/** The school years that have classes: the one in progress, the next ones, then the past. */
export function yearsOf(classes: readonly ClassOfYear[], currentYear: string): string[] {
  const years = [...new Set(classes.map(({ schoolYear }) => schoolYear))].sort();
  const isPast = (year: string) => year < currentYear;
  return [...years.filter((year) => !isPast(year)), ...years.filter(isPast).reverse()];
}

/**
 * The school year a screen opens on: the one in progress, or the closest one that has
 * classes. In August the new year has begun and its classes are often still to be created.
 */
export function yearToShow(classes: readonly ClassOfYear[], currentYear: string): string {
  const years = yearsOf(classes, currentYear);
  if (years.length === 0 || years.includes(currentYear)) return currentYear;
  return years.find((year) => year < currentYear) ?? years[0]!;
}

/** The classes of one school year at a time: the same names come back every September. */
export function useClassesOfYear<T extends ClassOfYear>(classes: readonly T[]) {
  const currentYear = useCurrentSchoolYear();
  const [chosenYear, showYear] = useState<string | null>(null);
  const year = chosenYear ?? yearToShow(classes, currentYear);
  return {
    classes: classes.filter(({ schoolYear }) => schoolYear === year),
    year,
    years: yearsOf(classes, currentYear),
    showYear,
  };
}

/** The classes a pupil can be put in: those of a year that is over are not offered any more. */
export function classesToJoin<T extends ClassOfYear>(
  classes: readonly T[],
  currentYear: string,
): T[] {
  const firstYear = yearToShow(classes, currentYear);
  return yearsOf(classes, currentYear)
    .filter((year) => year >= firstYear)
    .flatMap((year) => classes.filter(({ schoolYear }) => schoolYear === year));
}
