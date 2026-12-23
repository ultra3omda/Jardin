import { Injectable, NotFoundException } from '@nestjs/common';
import { PayslipStatus, type Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf } from '../student-health/shared/list-page';
import type {
  ListPayslipsQueryDto,
  ListPayslipsResponseDto,
  PayslipResponseDto,
} from './dto/payslip.dto';
import { employeeFilter } from './employee';
import { isHrAdmin } from './hr-access';
import { REFUSAL } from './hr-refusals';
import {
  PAYSLIP_CANCELLED,
  PAYSLIP_PARTS,
  toCancelledVersion,
  toPayslipResponse,
  type PayslipRow,
} from './payslip.mapper';

/**
 * Which payslips somebody may read. The direction reads them all; a deleted draft is gone, a
 * cancelled payslip is not. An employee reads what was issued to them, cancelled since or not,
 * never a draft: its amounts are not settled yet.
 */
function readableBy(user: AuthenticatedUser): Prisma.PayslipWhereInput {
  return isHrAdmin(user)
    ? { OR: [{ deletedAt: null }, { status: PayslipStatus.ISSUED }] }
    : { userId: user.id, status: PayslipStatus.ISSUED };
}

export async function findPayslip(
  db: Pick<Prisma.TransactionClient, 'payslip'>,
  id: string,
  user: AuthenticatedUser,
): Promise<PayslipRow> {
  const row = await db.payslip.findFirst({
    where: { ...readableBy(user), id, tenantId: schoolOf(user) },
    include: PAYSLIP_PARTS,
  });
  if (!row) throw new NotFoundException(REFUSAL.PAYSLIP_NOT_FOUND);
  return row;
}

@Injectable()
export class PayslipReader {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: ListPayslipsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListPayslipsResponseDto> {
    const tenantId = schoolOf(user);
    const { page, pageSize, skip } = pageOf(query);
    const where: Prisma.PayslipWhereInput = {
      ...readableBy(user),
      ...(await employeeFilter(this.prisma, tenantId, user, query)),
      ...(query.period ? { period: query.period } : {}),
      tenantId,
    };
    const [rows, total] = await Promise.all([
      this.prisma.payslip.findMany({
        where,
        include: PAYSLIP_PARTS,
        orderBy: [{ period: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.payslip.count({ where }),
    ]);
    const items = rows.map((row) => toPayslipResponse(row, { showsNotes: isHrAdmin(user) }));
    return { items, total, page, pageSize };
  }

  /** One payslip, with those that were issued before it for the same month then cancelled. */
  async getById(id: string, user: AuthenticatedUser): Promise<PayslipResponseDto> {
    const row = await findPayslip(this.prisma, id, user);
    const cancellations = await this.prisma.auditLog.findMany({
      where: {
        tenantId: row.tenantId,
        action: PAYSLIP_CANCELLED,
        metadata: { path: ['payslipId'], equals: id },
      },
      select: { metadata: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return {
      ...toPayslipResponse(row, { showsNotes: isHrAdmin(user) }),
      cancelledVersions: cancellations.map(toCancelledVersion),
    };
  }
}
