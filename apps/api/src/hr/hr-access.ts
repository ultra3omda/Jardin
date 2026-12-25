import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { REFUSAL } from './hr-refusals';

/** Who writes in the staff file, for the audit trail. */
export interface HrAuthor {
  actor: AuthenticatedUser;
  meta: RequestMeta;
}

/** The direction keeps everybody's file; an employee reads their own and no other. */
export function isHrAdmin({ role }: Pick<AuthenticatedUser, 'role'>): boolean {
  return role === UserRole.SCHOOL_ADMIN || role === UserRole.SUPER_ADMIN;
}

export function assertHrAdmin(user: Pick<AuthenticatedUser, 'role'>): void {
  if (!isHrAdmin(user)) throw new ForbiddenException(REFUSAL.HR_ADMIN_REQUIRED);
}
