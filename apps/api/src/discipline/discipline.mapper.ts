import type { Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import type { DisciplineIncidentResponseDto } from './dto/discipline.dto';

export const WITH_PUPIL = {
  student: { select: { firstName: true, lastName: true } },
} satisfies Prisma.DisciplineIncidentInclude;

export type IncidentRow = Prisma.DisciplineIncidentGetPayload<{ include: typeof WITH_PUPIL }>;

export function toIncidentDto(row: IncidentRow): DisciplineIncidentResponseDto {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: `${row.student.firstName} ${row.student.lastName}`,
    classId: row.classId,
    type: row.type,
    occurredAt: fromDateColumn(row.occurredAt),
    description: row.description,
    sanction: row.sanction,
    status: row.status,
    resolutionNote: row.resolutionNote,
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
    reportedById: row.reportedById,
    resolvedById: row.resolvedById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
