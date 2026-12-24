import type { SchoolClass } from '@/lib/api/classes';

/** What is needed to sort classes by year. Years are written `2026-2027`, so they compare as text. */
type ClassOfYear = Pick<SchoolClass, 'schoolYear'>;

export interface YearOfClasses<T> {
  schoolYear: string;
  classes: T[];
}

/** The classes by school year: the year in progress, the next ones, then the past from the latest. */
export function groupByYear<T extends ClassOfYear>(
  classes: readonly T[],
  currentYear: string,
): YearOfClasses<T>[] {
  const years = [...new Set(classes.map((c) => c.schoolYear))].sort();
  const toCome = years.filter((year) => year >= currentYear);
  const past = years.filter((year) => year < currentYear).reverse();
  return [...toCome, ...past].map((schoolYear) => ({
    schoolYear,
    classes: classes.filter((c) => c.schoolYear === schoolYear),
  }));
}

/** The school years that have classes, in the order they are offered. */
export function yearsOf(classes: readonly ClassOfYear[], currentYear: string): string[] {
  return groupByYear(classes, currentYear).map((year) => year.schoolYear);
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

/** The classes a pupil can be put in: those of a year that is over are not offered any more. */
export function classesToJoin<T extends ClassOfYear>(
  classes: readonly T[],
  currentYear: string,
): T[] {
  const firstYear = yearToShow(classes, currentYear);
  return classes.filter((c) => c.schoolYear >= firstYear);
}
