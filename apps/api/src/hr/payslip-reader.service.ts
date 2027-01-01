import { Injectable, NotFoundException } from '@nestjs/common';
import { PayslipStatus, type Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { loadReactPdf } from '../common/pdf/react-pdf';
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
import { answerOf } from './payslip-month';
import { toPayslipPage } from './payslip-page';
import { buildPayslipDocument } from './templates/payslip-document';

/**
 * Which payslips somebody may read. The direction reads them all; a deleted draft is gone, a
 * cancelled payslip is not. An employee reads what was issued to them, cancelled since or not,
 * never a draft: its amounts are not settled yet.
 */
function readableBy(user: AuthenticatedUser): Prisma.PayslipWhereInput {
  return isHrAdmin(user)
    ? { OR: [{ deletedAt: null }, { status: PayslipStatus.ISSUED }] }
    : issuedTo(user.id);
}

/** What an employee reads of their own payslips. */
export const issuedTo = (userId: string): Prisma.PayslipWhereInput => ({
  userId,
  status: PayslipStatus.ISSUED,
});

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
    return this.complete(await findPayslip(this.prisma, id, user), user);
  }

  /** The page to print or to keep, for whoever may read the payslip. */
  async print(id: string, user: AuthenticatedUser): Promise<{ file: Buffer; period: string }> {
    const row = await findPayslip(this.prisma, id, user);
    const [payslip, school, timeZone, pdf] = await Promise.all([
      this.complete(row, user),
      this.prisma.tenant.findUniqueOrThrow({
        where: { id: row.tenantId },
        select: { name: true, type: true },
      }),
      timeZoneOf(this.prisma, row.tenantId),
      loadReactPdf(),
    ]);
    const page = toPayslipPage(payslip, {
      schoolName: school.name,
      schoolType: school.type,
      timeZone,
      employeeRole: row.employee.role,
    });
    return { file: await pdf.renderToBuffer(buildPayslipDocument(pdf, page)), period: row.period };
  }

  private async complete(row: PayslipRow, user: AuthenticatedUser): Promise<PayslipResponseDto> {
    const cancellations = await this.prisma.auditLog.findMany({
      where: {
        tenantId: row.tenantId,
        action: PAYSLIP_CANCELLED,
        metadata: { path: ['payslipId'], equals: row.id },
      },
      select: { metadata: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return {
      ...(isHrAdmin(user)
        ? await answerOf(this.prisma, row)
        : toPayslipResponse(row, { showsNotes: false })),
      cancelledVersions: cancellations.map(toCancelledVersion),
    };
  }
}
