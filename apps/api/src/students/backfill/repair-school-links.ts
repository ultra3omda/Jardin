import { currentSchoolYear } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { type Prisma, type PrismaClient, RelationType, UserRole } from '@prisma/client';
import { z } from 'zod';

import { classesOfYear } from '../../classes/class-lookup';
import { normalizeEmail } from '../../users/accounts/new-account';
import {
  judge,
  pairOf,
  PUPIL_SELECT,
  type School,
  type Verdict,
  type VerdictOptions,
} from './link-verdicts';

/** What was done for a school, or would be. Counts only: this may end up in a public log. */
export interface LinksRepair {
  /** Pupils without a class, put in the one that their file names. */
  classesAttached: number;
  /** Pupils whose file carried a former name of their class. */
  classNamesCopied: number;
  /** Pupils without a class, whose file does not say for sure which one it is this year. */
  pupilsToPlace: number;
  /** Children shown to the parent whose address is on their file. */
  parentsLinked: number;
  /** Children whose address is the one of a parent who may have been removed from the file. */
  parentsToReview: number;
  /** Children that no parent sees, because their address has no open account. */
  parentsWithoutAccount: number;
}

export interface RepairOptions extends VerdictOptions {
  /** Without it the counts say what would be done, and nothing is written. */
  apply: boolean;
}

type Tx = Prisma.TransactionClient;
type VerdictOf<K extends Verdict['kind']> = Extract<Verdict, { kind: K }>;

const REPAIR_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;
const ORIGIN = 'backfill';

/** What `DELETE /parent-relations/:id` leaves in the audit trail. */
const CLOSED_LINK = 'parent_link.deleted';
const closedLinkSchema = z.object({ parentUserId: z.string(), studentId: z.string() });

/**
 * Ties the pupils of a school to their class and to their parents, for the files
 * written when a class name and an address were enough. Can be run again: what is
 * already linked stays as it is.
 */
export function repairSchoolLinks(
  db: PrismaClient,
  tenantId: string,
  { apply, ...options }: RepairOptions,
): Promise<LinksRepair> {
  return db.$transaction(async (tx) => {
    const school = await loadSchool(tx, tenantId);
    const pupils = await tx.student.findMany({
      where: { tenantId, deletedAt: null },
      select: PUPIL_SELECT,
      orderBy: { id: 'asc' },
    });
    const verdicts = pupils.flatMap((pupil) => judge(pupil, school, options));
    if (apply) {
      await writeClasses(tx, tenantId, verdicts);
      await writeLinks(tx, tenantId, verdicts);
    }
    return {
      classesAttached: only(verdicts, 'attach').length,
      classNamesCopied: only(verdicts, 'rename').length,
      pupilsToPlace: only(verdicts, 'place').length,
      parentsLinked: only(verdicts, 'link').length,
      parentsToReview: only(verdicts, 'review').length,
      parentsWithoutAccount: only(verdicts, 'no_account').length,
    };
  }, REPAIR_TRANSACTION);
}

function only<K extends Verdict['kind']>(verdicts: readonly Verdict[], kind: K): VerdictOf<K>[] {
  return verdicts.filter((verdict): verdict is VerdictOf<K> => verdict.kind === kind);
}

async function loadSchool(tx: Tx, tenantId: string): Promise<School> {
  const { timezone } = await tx.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { timezone: true },
  });
  const thisYear = currentSchoolYear(timezone);
  const parents = await tx.user.findMany({
    where: { tenantId, role: UserRole.PARENT, deletedAt: null },
    select: { id: true, email: true },
  });
  const closed = await tx.auditLog.findMany({
    where: { tenantId, action: CLOSED_LINK },
    select: { metadata: true },
  });
  return {
    timezone,
    thisYear,
    classesThisYear: await classesOfYear(tx, tenantId, thisYear),
    parentByAddress: new Map(parents.map(({ id, email }) => [normalizeEmail(email), id])),
    closedLinks: new Set(
      closed.flatMap(({ metadata }) => {
        const link = closedLinkSchema.safeParse(metadata);
        return link.success ? [pairOf(link.data.parentUserId, link.data.studentId)] : [];
      }),
    ),
  };
}

async function writeClasses(tx: Tx, tenantId: string, verdicts: readonly Verdict[]): Promise<void> {
  const attached = byClass(only(verdicts, 'attach'));
  const renamed = byClass(only(verdicts, 'rename'));
  for (const { schoolClass, studentIds } of [...attached, ...renamed]) {
    await tx.student.updateMany({
      where: { tenantId, id: { in: studentIds } },
      data: { classId: schoolClass.id, classroom: schoolClass.name },
    });
  }
  if (attached.length === 0) return;
  await trace(tx, tenantId, 'student.class_attached', 'student', {
    moves: attached.map(({ schoolClass, studentIds }) => ({
      classId: schoolClass.id,
      studentIds,
    })),
  });
}

function byClass(moves: readonly VerdictOf<'attach' | 'rename'>[]) {
  const classes = new Map(moves.map(({ schoolClass }) => [schoolClass.id, schoolClass]));
  return [...classes.values()].map((schoolClass) => ({
    schoolClass,
    studentIds: moves
      .filter((move) => move.schoolClass.id === schoolClass.id)
      .map((move) => move.studentId),
  }));
}

async function writeLinks(tx: Tx, tenantId: string, verdicts: readonly Verdict[]): Promise<void> {
  const links = only(verdicts, 'link').map(({ parentUserId, studentId, isPrimaryContact }) => ({
    parentUserId,
    studentId,
    isPrimaryContact,
    // Nobody wrote down who they are to the child: the direction can say it on the file.
    relationType: RelationType.OTHER,
  }));
  if (links.length === 0) return;
  await tx.parentStudent.createMany({
    data: links.map((link) => ({ id: createId(), tenantId, ...link })),
    skipDuplicates: true,
  });
  await trace(tx, tenantId, 'parent_link.created', 'parent_link', { links });
}

/** Nobody is signed in while a script runs: the trail says where the change comes from. */
async function trace(
  tx: Tx,
  tenantId: string,
  action: string,
  resource: string,
  details: Prisma.InputJsonObject,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      id: createId(),
      tenantId,
      action,
      resource,
      metadata: { origin: ORIGIN, ...details },
    },
  });
}
