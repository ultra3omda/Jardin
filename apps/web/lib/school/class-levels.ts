import type { SchoolClass } from '@/lib/api/classes';

const sameLevel = (level: string) => level.trim().toLowerCase();

/**
 * The levels that the classes of a year have, each once: « CP » and « cp » are the same one, for
 * the API too. Nobody types a level: a fee for « C.P. » would be for nobody.
 */
export function levelsOf(
  classes: readonly Pick<SchoolClass, 'level' | 'schoolYear'>[],
  schoolYear: string,
): string[] {
  const levels = classes
    .filter((each) => each.schoolYear === schoolYear && each.level.trim() !== '')
    .map(({ level }) => level.trim());
  return levels.filter(
    (level, index) => levels.findIndex((other) => sameLevel(other) === sameLevel(level)) === index,
  );
}

/** This level as the list writes it, or an empty text when no class has it. */
export const levelAmong = (levels: readonly string[], level: string | null): string =>
  levels.find((each) => sameLevel(each) === sameLevel(level ?? '')) ?? '';
