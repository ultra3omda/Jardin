import { BadRequestException } from '@nestjs/common';
import type { FeeType, Prisma, Student } from '@prisma/client';

import { findClassOfSchool } from '../../attendance/classroom/school-checks';
import { compareByName } from '../../students/student-name-search';
import { CURRENT_STUDENT } from '../../students/student-roster';
import type { AssignFeeDto } from './dto/assign-fee.dto';

type Db = Pick<Prisma.TransactionClient, 'class' | 'student'>;

export interface TargetPupil extends Pick<Student, 'id' | 'firstName' | 'lastName'> {
  className: string | null;
}

/**
 * The pupils a request is about: those who are today in this class, or in a class of
 * this level. Never those of another year than the one of the fee: last year's
 * price would be asked again, or this year's asked twice.
 */
export async function findTarget(
  db: Db,
  fee: FeeType,
  { classId, level, schoolYear }: AssignFeeDto,
): Promise<TargetPupil[]> {
  if (schoolYear && schoolYear !== fee.schoolYear) throw yearMismatch(fee.schoolYear);
  if (!classId === !level) {
    throw new BadRequestException({
      code: 'FEE_TARGET_REQUIRED',
      message: 'Choisissez une classe ou un niveau.',
    });
  }
  const classes = classId ? [await classOfYear(db, fee, classId)] : await ofLevel(db, fee, level!);
  const names = new Map(classes.map(({ id, name }) => [id, name]));
  const pupils = await db.student.findMany({
    where: { tenantId: fee.tenantId, classId: { in: [...names.keys()] }, ...CURRENT_STUDENT },
    select: { id: true, firstName: true, lastName: true, classId: true },
  });
  if (pupils.length === 0) {
    throw new BadRequestException({
      code: 'FEE_NO_STUDENT',
      message: "Aucun élève n'est inscrit dans cette classe ou ce niveau pour l'année du frais.",
    });
  }
  return [...pupils]
    .sort(compareByName)
    .map(({ classId: inClass, ...pupil }) => ({ ...pupil, className: names.get(inClass!)! }));
}

async function classOfYear(db: Db, { tenantId, schoolYear }: FeeType, classId: string) {
  const found = await findClassOfSchool(db, tenantId, classId);
  if (found.schoolYear !== schoolYear) throw yearMismatch(schoolYear);
  return found;
}

const asOneLevel = (written: string): string => written.trim().toLowerCase();

/**
 * The level is what the school wrote on its classes: "CP" and "cp" are the same one, as
 * in the list of the site. Not left to the database, for which "CP_1" is also "CPA1".
 */
async function ofLevel(db: Db, { tenantId, schoolYear }: FeeType, level: string) {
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
