import { Injectable } from '@nestjs/common';
import { FeeAssignmentStatus, InvoiceStatus, Prisma } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { groupBy } from '../../common/group-by';
import { PrismaService } from '../../common/prisma/prisma.service';
import { parentsToTell } from '../invoice-notices';
import type { FeeInvoiceDto, FeeInvoicesDto, OtherFeeDto } from './dto/fee-invoices.dto';
import { feeAssignmentNotFound } from './held-assignments';
import { duesOf, type InstalmentDue } from './instalment-dues';

type Billed = Pick<InstalmentDue, 'invoiceId' | 'isFree'> & { amount: Prisma.Decimal };

const sumOf = (instalments: readonly { amount: Prisma.Decimal }[]): Prisma.Decimal =>
  instalments.reduce((sum, { amount }) => sum.add(amount), new Prisma.Decimal(0));

/** G2 — What the invoices of a fee allow: to take it back, or to lower it. */
@Injectable()
export class FeeInvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Asked when the question is, rather than with the list: something may have been paid since. */
  async read(user: AuthenticatedUser, id: string): Promise<FeeInvoicesDto> {
    const tenantId = schoolOf(user);
    const fee = await this.prisma.feeAssignment.findFirst({
      where: { id, tenantId, status: { not: FeeAssignmentStatus.CANCELLED } },
      select: { studentId: true, installments: true },
    });
    if (!fee) throw feeAssignmentNotFound();
    const dues = await duesOf(this.prisma, tenantId, fee.installments);
    const instalments = fee.installments.map((each) => ({ ...each, ...dues.get(each.id)! }));
    const { invoices, lowestAmount } = await invoicesOf(this.prisma, tenantId, instalments);
    const parents = await parentsToTell(this.prisma, tenantId, fee.studentId);
    return {
      invoices,
      otherFees: await this.otherFeesOn(tenantId, id, invoices.filter(canGo)),
      paidAmount: sumOf(
        instalments.map(({ amount, left }) => ({ amount: amount.sub(left) })),
      ).toNumber(),
      lowestAmount,
      parentsTold: parents.length > 0,
    };
  }

  private async otherFeesOn(
    tenantId: string,
    assignmentId: string,
    invoices: readonly FeeInvoiceDto[],
  ): Promise<OtherFeeDto[]> {
    const others = await this.prisma.feeInstallment.findMany({
      where: {
        tenantId,
        invoiceId: { in: invoices.map(({ id }) => id) },
        assignmentId: { not: assignmentId },
      },
      select: { amount: true, assignment: { select: { feeType: { select: { name: true } } } } },
      orderBy: { assignment: { feeType: { name: 'asc' } } },
    });
    const byFee = groupBy(others, ({ assignment }) => assignment.feeType.name);
    return [...byFee].map(([feeName, instalments]) => ({
      feeName,
      amount: sumOf(instalments).toNumber(),
    }));
  }
}

const canGo = ({ canBeCancelled }: FeeInvoiceDto): boolean => canBeCancelled;

/**
 * The invoices these instalments of a fee are on, the first due first, and the lowest its amount
 * can be once those that can be cancelled are: what remains is paid, or on the same invoice as
 * something that is.
 */
export async function invoicesOf(
  db: Pick<Prisma.TransactionClient, 'invoice'>,
  tenantId: string,
  instalments: readonly Billed[],
): Promise<{ invoices: FeeInvoiceDto[]; lowestAmount: number }> {
  const found = await db.invoice.findMany({
    where: { tenantId, id: { in: instalments.flatMap(({ invoiceId }) => invoiceId ?? []) } },
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      _count: { select: { payments: true } },
    },
    orderBy: [{ dueDate: 'asc' }, { number: 'asc' }],
  });
  const invoices = found.map(({ id, number, title, status, _count }) => ({
    id,
    number,
    title,
    canBeCancelled: status !== InvoiceStatus.PAID && _count.payments === 0,
  }));
  const going = new Set<string | null>(invoices.filter(canGo).map(({ id }) => id));
  const staying = instalments.filter(({ isFree, invoiceId }) => !isFree && !going.has(invoiceId));
  return { invoices, lowestAmount: sumOf(staying).toNumber() };
}
