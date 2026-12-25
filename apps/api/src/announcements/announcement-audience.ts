import { AnnouncementAudience, UserRole, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

/** They publish for everybody, so they read everything, planned announcements included. */
const DIRECTION: readonly UserRole[] = [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN];

const ROLE_OF = {
  [AnnouncementAudience.PARENTS]: UserRole.PARENT,
  [AnnouncementAudience.TEACHERS]: UserRole.TEACHER,
  [AnnouncementAudience.STAFF]: UserRole.STAFF,
} as const;

export const isDirection = (role: UserRole): boolean => DIRECTION.includes(role);

/** The accounts an announcement is for. */
export function audienceWhere(audience: AnnouncementAudience): Prisma.UserWhereInput {
  return audience === AnnouncementAudience.ALL ? {} : { role: ROLE_OF[audience] };
}

/**
 * The announcements somebody may read, for every screen that shows some: those
 * meant for their role, once published, and their own at any time. To be added
 * to the conditions on the school and on `deletedAt`.
 */
export function announcementsReadableBy(
  reader: Pick<AuthenticatedUser, 'id' | 'role'>,
  now: Date = new Date(),
): Prisma.AnnouncementWhereInput {
  if (isDirection(reader.role)) return {};

  const meantForThem = Object.values(AnnouncementAudience).filter(
    (audience) => audience === AnnouncementAudience.ALL || ROLE_OF[audience] === reader.role,
  );
  return {
    OR: [{ authorId: reader.id }, { audience: { in: meantForThem }, publishAt: { lte: now } }],
  };
}
