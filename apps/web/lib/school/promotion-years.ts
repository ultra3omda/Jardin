import { schoolYearFrom } from '@ecole-saas/shared';

import type { SchoolClass } from '@/lib/api/classes';

type CountedClass = Pick<SchoolClass, 'schoolYear' | 'studentCount'>;

const YEARS_AHEAD = [0, 1, 2];

/** The years pupils can go to: those that have classes, and the next ones, in order. */
export function promotionYears(classes: readonly CountedClass[], currentYear: string): string[] {
  const near = YEARS_AHEAD.map((offset) => schoolYearFrom(currentYear, offset));
  return [...new Set([...classes.map(({ schoolYear }) => schoolYear), ...near])].sort();
}

/** The year most pupils are in: the one a promotion starts from, in June as in September. */
export function yearOfThePupils(classes: readonly CountedClass[], currentYear: string): string {
  const pupilsIn = (year: string) =>
    classes
      .filter(({ schoolYear }) => schoolYear === year)
      .reduce((total, { studentCount = 0 }) => total + studentCount, 0);
  return classes.reduce(
    (best, { schoolYear }) => (pupilsIn(schoolYear) > pupilsIn(best) ? schoolYear : best),
    currentYear,
  );
}
