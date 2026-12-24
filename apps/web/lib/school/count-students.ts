import type { SchoolTerms } from './use-school-terms';

/** `1 élève`, `312 élèves`, `2 enfants`: as the school calls them. */
export function countStudents(
  count: number,
  { student, students }: Pick<SchoolTerms, 'student' | 'students'>,
): string {
  return `${count} ${(count > 1 ? students : student).toLowerCase()}`;
}
