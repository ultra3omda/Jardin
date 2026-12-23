import { ForbiddenException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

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
