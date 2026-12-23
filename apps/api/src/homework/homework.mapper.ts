import { SubmissionStatus, type Prisma } from '@prisma/client';

import type { HomeworkResponseDto } from './dto/homework.dto';

export const WITH_NAMES = {
  class: { select: { name: true } },
  subject: { select: { name: true } },
} satisfies Prisma.HomeworkInclude;

export type HomeworkRow = Prisma.HomeworkGetPayload<{ include: typeof WITH_NAMES }>;

export type SubmissionCounts = Pick<HomeworkResponseDto, 'submissionCount' | 'submittedCount'>;

const NOTHING_YET: SubmissionCounts = { submissionCount: 0, submittedCount: 0 };

const HANDED_IN: ReadonlySet<SubmissionStatus> = new Set([
  SubmissionStatus.SUBMITTED,
  SubmissionStatus.LATE,
]);

/** What was recorded for each of these homework items, without reading the submissions. */
export async function countSubmissions(
  db: Pick<Prisma.TransactionClient, 'homeworkSubmission'>,
  tenantId: string,
  homeworkIds: string[],
): Promise<Map<string, SubmissionCounts>> {
  const groups = await db.homeworkSubmission.groupBy({
    by: ['homeworkId', 'status'],
    where: { tenantId, homeworkId: { in: homeworkIds }, student: { deletedAt: null } },
    _count: { _all: true },
  });
  const counts = new Map<string, SubmissionCounts>();
  for (const { homeworkId, status, _count } of groups) {
    const { submissionCount, submittedCount } = counts.get(homeworkId) ?? NOTHING_YET;
    counts.set(homeworkId, {
      submissionCount: submissionCount + _count._all,
      submittedCount: submittedCount + (HANDED_IN.has(status) ? _count._all : 0),
    });
  }
  return counts;
}

export function toHomeworkDto(
  row: HomeworkRow,
  counts: SubmissionCounts = NOTHING_YET,
): HomeworkResponseDto {
  return {
    id: row.id,
    classId: row.classId,
    className: row.class.name,
    subjectId: row.subjectId,
    subjectName: row.subject?.name ?? null,
    title: row.title,
    instructions: row.instructions,
    attachmentUrl: row.attachmentUrl,
    dueDate: row.dueDate,
    createdById: row.createdById,
    ...counts,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
