import { matchesSearch } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { FeeAssignmentStatus, type Prisma } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';
import { inOrder, pageOfIds } from '../../student-health/shared/list-page';
import { compareByName } from '../../students/student-name-search';
import type {
  ListFeeAssignmentsQueryDto,
  ListFeeAssignmentsResponseDto,
} from './dto/fee-assignments.dto';
import { ASSIGNMENT_DETAIL, toFeeAssignmentDto } from './fee-assignment-view';
import { duesOf } from './instalment-dues';

/** G2 — Which pupils owe which fee. */
@Injectable()
export class FeeAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** In the order of the names, then of the fees. */
  async list(
    user: AuthenticatedUser,
    query: ListFeeAssignmentsQueryDto,
  ): Promise<ListFeeAssignmentsResponseDto> {
    const tenantId = schoolOf(user);
    const found = await this.prisma.feeAssignment.findMany({
      where: assignmentsOf(tenantId, query),
      select: {
        id: true,
        feeType: { select: { name: true } },
        student: { select: { firstName: true, lastName: true } },
      },
    });
    const { search = '' } = query;
    // Matched here rather than in SQL: ILIKE does not see through accents.
    const sorted = found
      .filter(({ student }) => matchesSearch(`${student.firstName} ${student.lastName}`, search))
      .sort(
        (a, b) =>
          compareByName(a.student, b.student) || a.feeType.name.localeCompare(b.feeType.name, 'fr'),
      );
    const { ids, ...page } = pageOfIds(sorted, query);
    const rows = await this.prisma.feeAssignment.findMany({
      where: { tenantId, id: { in: ids } },
      include: ASSIGNMENT_DETAIL,
    });
    const dues = await duesOf(
      this.prisma,
      tenantId,
      rows.flatMap(({ installments }) => installments),
    );
    return { ...page, items: inOrder(ids, rows).map((row) => toFeeAssignmentDto(row, dues)) };
  }
}

function assignmentsOf(
  tenantId: string,
  { classId, feeTypeId, studentId, schoolYear, cancelled }: ListFeeAssignmentsQueryDto,
): Prisma.FeeAssignmentWhereInput {
  const { CANCELLED } = FeeAssignmentStatus;
  return {
    tenantId,
    feeTypeId,
    studentId,
    schoolYear,
    status: cancelled ? CANCELLED : { not: CANCELLED },
    student: { classId },
  };
}
