import type { Prisma } from '@prisma/client';

import { STILL_AT_SCHOOL } from './activity-lookup';
import type { ActivityReportSummaryDto, ActivityResponseDto } from './dto/activity.dto';

export const WITH_DETAILS = {
  _count: { select: { participations: { where: STILL_AT_SCHOOL } } },
  responsible: { select: { firstName: true, lastName: true, deletedAt: true } },
  class: { select: { name: true, deletedAt: true } },
  report: {
    select: {
      title: true,
      summary: true,
      photoUrls: true,
      visibleToParent: true,
      generatedAt: true,
    },
  },
} satisfies Prisma.ActivityInclude;

type ActivityRow = Prisma.ActivityGetPayload<{ include: typeof WITH_DETAILS }>;

function toReportSummary({
  generatedAt,
  ...report
}: NonNullable<ActivityRow['report']>): ActivityReportSummaryDto {
  return { ...report, generatedAt: generatedAt.toISOString() };
}

/** Someone who has left, or a class that no longer exists, is given as nobody. */
export function toActivityDto(row: ActivityRow, seesReport: boolean): ActivityResponseDto {
  const responsible = row.responsible?.deletedAt ? null : row.responsible;
  const group = row.class?.deletedAt ? null : row.class;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    durationMin: row.durationMin,
    location: row.location,
    responsibleUserId: responsible && row.responsibleUserId,
    responsibleName: responsible && `${responsible.firstName} ${responsible.lastName}`,
    classId: group && row.classId,
    className: group && group.name,
    participantCount: row._count.participations,
    report: seesReport && row.report ? toReportSummary(row.report) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
