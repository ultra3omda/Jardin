import type { Subject } from '@/lib/api/subjects';

const written = (level: string) => level.trim().toLowerCase();

/** The subjects taught at a level. One without any level is taught at all of them. */
export function subjectsOfLevel<T extends Pick<Subject, 'levels'>>(
  subjects: readonly T[],
  level: string,
): T[] {
  return subjects.filter(
    ({ levels }) => levels.length === 0 || levels.map(written).includes(written(level)),
  );
}
