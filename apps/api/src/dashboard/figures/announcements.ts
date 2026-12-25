import { AnnouncementAudience, type Prisma, UserRole } from '@prisma/client';

import type { PrismaService } from '../../common/prisma/prisma.service';
import type { DashboardScope } from '../dashboard-scope';
import type { AnnouncementBriefDto } from '../dto/dashboard.dto';
import { writtenDate } from '../written-date';

const LATEST_ANNOUNCEMENTS = 3;

const AUDIENCE_OF: Partial<Record<UserRole, AnnouncementAudience>> = {
  [UserRole.PARENT]: AnnouncementAudience.PARENTS,
  [UserRole.TEACHER]: AnnouncementAudience.TEACHERS,
  [UserRole.STAFF]: AnnouncementAudience.STAFF,
};

/** The direction reads them all; the others what is meant for them, and what they wrote. */
function meantFor({ role, userId }: DashboardScope): Prisma.AnnouncementWhereInput {
  const audience = AUDIENCE_OF[role];
  if (!audience) return {};
  return {
    OR: [{ audience: { in: [AnnouncementAudience.ALL, audience] } }, { authorId: userId }],
  };
}

/** The latest ones already published. */
export async function latestAnnouncements(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<AnnouncementBriefDto[]> {
  const rows = await prisma.announcement.findMany({
    where: {
      tenantId: scope.tenantId,
      deletedAt: null,
      publishAt: { lte: new Date() },
      ...meantFor(scope),
    },
    orderBy: [{ publishAt: 'desc' }, { id: 'asc' }],
    take: LATEST_ANNOUNCEMENTS,
    select: { title: true, publishAt: true },
  });
  return rows.map(({ title, publishAt }) => ({
    title,
    date: writtenDate(publishAt, scope.timeZone),
  }));
}
