import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import type { NewParentLink } from '../../parent-relations/parent-links.service';
import type { NewPupil } from './examine-pupils';

const DEFAULT_COUNTRY = 'TN';

export interface RegisteredPupils {
  studentIds: string[];
  /** The access to open for the parents who already have an account. */
  links: NewParentLink[];
}

/** Writes the pupils of a file at once, each in their class, and says whom to link them to. */
export async function registerPupils(
  tx: Pick<Prisma.TransactionClient, 'student'>,
  tenantId: string,
  newPupils: readonly NewPupil[],
): Promise<RegisteredPupils> {
  const pupils = newPupils.map((newPupil) => ({ id: createId(), ...newPupil }));
  await tx.student.createMany({
    data: pupils.map(({ id, row, schoolClass }) => ({
      id,
      tenantId,
      firstName: row.firstName,
      lastName: row.lastName,
      dateOfBirth: row.dateOfBirth,
      sex: row.sex,
      classId: schoolClass.id,
      classroom: schoolClass.name,
      parentEmail: row.parentEmail,
      nationality: row.nationality,
      city: row.city,
      country: row.country ?? DEFAULT_COUNTRY,
      motherTongue: row.motherTongue,
      siblingsCount: row.siblingsCount,
    })),
  });
  return {
    studentIds: pupils.map(({ id }) => id),
    links: pupils.flatMap(({ id, row, parentUserId }) =>
      parentUserId
        ? [
            {
              tenantId,
              parentUserId,
              studentId: id,
              relationType: row.relationType,
              isPrimaryContact: true,
            },
          ]
        : [],
    ),
  };
}
