import { ForbiddenException } from '@nestjs/common';
import { Prisma, StudentStatus, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { StudentListStatus } from './dto/student.dto';

/** The phone app shows these words as they are. */
export const STUDENT_NOT_FOUND = {
  code: 'STUDENT_NOT_FOUND',
  message: "Cet élève n'existe pas ou n'est plus dans l'établissement.",
};

/** The children of a parent: a link is the only thing that opens a child's file. */
export function childrenOf(parentUserId: string): Prisma.StudentWhereInput {
  return { parentRelations: { some: { parentUserId } } };
}

/**
 * Which pupils an account may see when it reads them as a collection. The
 * paginated list and the directory both start from this filter, so they can
 * never disagree: the direction, teachers and staff see the whole school, a
 * parent only the children they are linked to.
 */
export function visibleStudentsWhere(currentUser: AuthenticatedUser): Prisma.StudentWhereInput {
  if (!currentUser.tenantId) {
    throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  }
  return {
    tenantId: currentUser.tenantId,
    deletedAt: null,
    ...(currentUser.role === UserRole.PARENT ? childrenOf(currentUser.id) : {}),
  };
}

/**
 * Whom a list shows: the pupils of today, unless it asks for those who left or
 * for the archive. A parent who asks for nothing also gets a child who left:
 * their report cards and invoices are still to be read.
 */
export function listedAs(
  status: StudentListStatus | undefined,
  currentUser: AuthenticatedUser,
): Prisma.StudentWhereInput {
  if (status === StudentListStatus.ARCHIVED) {
    if (currentUser.role !== UserRole.SCHOOL_ADMIN) {
      throw new ForbiddenException({
        code: 'STUDENT_ARCHIVE_FORBIDDEN',
        message: 'Seule la direction peut consulter les élèves archivés.',
      });
    }
    return { deletedAt: { not: null } };
  }
  if (status) return { status };
  return currentUser.role === UserRole.PARENT ? {} : { status: StudentStatus.ACTIVE };
}

/** Word by word: a full name spans two columns, whatever the order it is typed in. */
export function namedLike(search: string | undefined): Prisma.StudentWhereInput {
  const words = search?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length === 0) return {};
  return {
    AND: words.map((word) => ({
      OR: [
        { firstName: { contains: word, mode: 'insensitive' as const } },
        { lastName: { contains: word, mode: 'insensitive' as const } },
      ],
    })),
  };
}
