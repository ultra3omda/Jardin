import { BadRequestException } from '@nestjs/common';
import { type FeeType, Prisma, type Student, StudentStatus } from '@prisma/client';

import { findClassOfSchool } from '../../attendance/classroom/school-checks';
import { compareByName } from '../../students/student-name-search';
import { CURRENT_STUDENT } from '../../students/student-roster';
import type { AssignFeeDto } from './dto/assign-fee.dto';

export interface TargetPupil extends Pick<Student, 'id' | 'firstName' | 'lastName'> {
  className: string | null;
}

export interface Target {
  /** Those who are today in this class, or in a class of this level. */
  everybody: TargetPupil[];
  /** Whom the fee is for: everybody, or only the ones the request names among them. */
  asked: TargetPupil[];
}

/**
 * The pupils a request is about. Never those of another year than the one of the fee: last
 * year's price would be asked again, or this year's asked twice. With `hold`, none of them
 * leaves the school before the end of the transaction.
 */
export async function findTarget(
  db: Prisma.TransactionClient,
  fee: FeeType,
  { classId, level, studentIds, schoolYear }: AssignFeeDto,
  { hold = false } = {},
): Promise<Target> {
  if (schoolYear && schoolYear !== fee.schoolYear) throw yearMismatch(fee.schoolYear);
  if (!classId === !level) {
    throw new BadRequestException({
      code: 'FEE_TARGET_REQUIRED',
      message: 'Choisissez une classe ou un niveau.',
    });
  }
  const classes = classId ? [await classOfYear(db, fee, classId)] : await ofLevel(db, fee, level!);
  const names = new Map(classes.map(({ id, name }) => [id, name]));
  if (hold) await holdPupilsOf(db, fee.tenantId, [...names.keys()]);
  const pupils = await db.student.findMany({
    where: {
      tenantId: fee.tenantId,
      classId: { in: [...names.keys()] },
      ...CURRENT_STUDENT,
    },
    select: { id: true, firstName: true, lastName: true, classId: true },
  });
  const everybody = [...pupils]
    .sort(compareByName)
    .map(({ classId: inClass, ...pupil }) => ({ ...pupil, className: names.get(inClass!)! }));
  const named = studentIds && new Set(studentIds);
  const asked = named ? everybody.filter(({ id }) => named.has(id)) : everybody;
  if (asked.length === 0) {
    throw new BadRequestException({
      code: 'FEE_NO_STUDENT',
      message: "Aucun élève n'est inscrit dans cette classe ou ce niveau pour l'année du frais.",
    });
  }
  return { everybody, asked };
}

async function classOfYear(
  db: Prisma.TransactionClient,
  { tenantId, schoolYear }: FeeType,
  classId: string,
) {
  const found = await findClassOfSchool(db, tenantId, classId);
  if (found.schoolYear !== schoolYear) throw yearMismatch(schoolYear);
  return found;
}

/**
 * Keeps the pupils of these classes at the school until the end of the transaction: whoever
 * archives one of them waits, then finds what they owe. One order for everybody.
 */
async function holdPupilsOf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  classIds: string[],
): Promise<void> {
  if (classIds.length === 0) return;
  await tx.$queryRaw`
    SELECT id FROM students
    WHERE "tenantId" = ${tenantId} AND "classId" IN (${Prisma.join(classIds)})
      AND "deletedAt" IS NULL AND status = ${StudentStatus.ACTIVE}::"StudentStatus"
    ORDER BY id
    FOR SHARE`;
}

const asOneLevel = (written: string): string => written.trim().toLowerCase();

/**
 * The level is what the school wrote on its classes: "CP" and "cp" are the same one, as
 * in the list of the site. Not left to the database, for which "CP_1" is also "CPA1".
 */
async function ofLevel(
  db: Prisma.TransactionClient,
  { tenantId, schoolYear }: FeeType,
  level: string,
) {
  const classes = await db.class.findMany({
    where: { tenantId, schoolYear, deletedAt: null },
    select: { id: true, name: true, level: true },
  });
  return classes.filter((each) => asOneLevel(each.level) === asOneLevel(level));
}

const yearMismatch = (schoolYear: string) =>
  new BadRequestException({
    code: 'FEE_YEAR_MISMATCH',
    message: `Ce frais est celui de l'année ${schoolYear}. Choisissez une classe de cette année, ou créez le frais de l'autre année.`,
    schoolYear,
  });
