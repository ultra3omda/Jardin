import { ForbiddenException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

/**
 * Which pupils an account may see when it reads them as a collection. The
 * paginated list and the directory both start from this filter, so they can
 * never disagree: the direction, teachers and staff see the whole school, a
 * parent only the children registered under their e-mail address.
 */
export function visibleStudentsWhere(currentUser: AuthenticatedUser): Prisma.StudentWhereInput {
  if (!currentUser.tenantId) {
    throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  }
  return {
    tenantId: currentUser.tenantId,
    deletedAt: null,
    ...(currentUser.role === UserRole.PARENT
      ? { parentEmail: currentUser.email.toLowerCase() }
      : {}),
  };
}
