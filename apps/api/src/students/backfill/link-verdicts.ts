import { currentSchoolYear } from '@ecole-saas/shared';
import { type Prisma, StudentStatus } from '@prisma/client';

import { type ClassRef, matchClass } from '../../classes/class-lookup';
import { normalizeEmail } from '../../users/accounts/new-account';

export const PUPIL_SELECT = {
  id: true,
  status: true,
  classroom: true,
  parentEmail: true,
  updatedAt: true,
  class: { select: { id: true, name: true, schoolYear: true, deletedAt: true } },
  parentRelations: { select: { parentUserId: true, isPrimaryContact: true } },
} satisfies Prisma.StudentSelect;

export type Pupil = Prisma.StudentGetPayload<{ select: typeof PUPIL_SELECT }>;

/** What has to be known about a school to decide for each of its pupils. */
export interface School {
  timezone: string;
  thisYear: string;
  classesThisYear: readonly ClassRef[];
  parentByAddress: ReadonlyMap<string, string>;
  /** The `pairOf` every link that somebody closed. */
  closedLinks: ReadonlySet<string>;
}

export interface VerdictOptions {
  /**
   * Also link the address of a child who already has another parent. A parent
   * removed from a file used to keep seeing the child through that address, so
   * nothing tells a parent who was never linked from a parent who was taken away.
   */
  linkSecondParents?: boolean;
}

export type Verdict =
  /** No class, and the file names one of this year. */
  | { kind: 'attach'; studentId: string; schoolClass: ClassRef }
  /** In a class, under a former name of it. */
  | { kind: 'rename'; studentId: string; schoolClass: ClassRef }
  /** Nothing says for sure which class of this year. */
  | { kind: 'place' }
  /** The address on the file belongs to a parent who cannot see the child. */
  | { kind: 'link'; studentId: string; parentUserId: string; isPrimaryContact: boolean }
  /** Same, but that parent may have been removed on purpose. */
  | { kind: 'review' }
  /** Nobody sees the child: the address has no open account. */
  | { kind: 'no_account' };

export function pairOf(parentUserId: string, studentId: string): string {
  return `${parentUserId}|${studentId}`;
}

/** What a file written before links existed is missing: nothing, a class, a parent or both. */
export function judge(pupil: Pupil, school: School, options: VerdictOptions = {}): Verdict[] {
  return [judgeClass(pupil, school), judgeParent(pupil, school, options)].flatMap(
    (verdict) => verdict ?? [],
  );
}

function judgeClass(pupil: Pupil, school: School): Verdict | null {
  const { id: studentId, class: current } = pupil;
  if (current && !current.deletedAt) {
    return current.name === pupil.classroom
      ? null
      : { kind: 'rename', studentId, schoolClass: current };
  }
  if (pupil.status !== StudentStatus.ACTIVE || !pupil.classroom.trim()) return null;

  // `CP-A` written last year is last year's CP-A, whose pupils are now in CE1.
  const year = current?.schoolYear ?? currentSchoolYear(school.timezone, pupil.updatedAt);
  const schoolClass =
    year === school.thisYear ? matchClass(school.classesThisYear, pupil.classroom) : null;
  return schoolClass ? { kind: 'attach', studentId, schoolClass } : { kind: 'place' };
}

function judgeParent(
  pupil: Pupil,
  school: School,
  { linkSecondParents = false }: VerdictOptions,
): Verdict | null {
  const { id: studentId, parentRelations: links } = pupil;
  const address = normalizeEmail(pupil.parentEmail);
  if (!address) return null;

  const parentUserId = school.parentByAddress.get(address);
  if (!parentUserId) return links.length === 0 ? { kind: 'no_account' } : null;
  if (links.some((link) => link.parentUserId === parentUserId)) return null;

  const mayHaveBeenRemoved = links.length > 0 && !linkSecondParents;
  if (mayHaveBeenRemoved || school.closedLinks.has(pairOf(parentUserId, studentId))) {
    return { kind: 'review' };
  }
  const isPrimaryContact = !links.some((link) => link.isPrimaryContact);
  return { kind: 'link', studentId, parentUserId, isPrimaryContact };
}
