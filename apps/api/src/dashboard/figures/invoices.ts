import { InvoiceStatus, Prisma, UserRole } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { DashboardScope } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

type InvoiceFigures = Pick<
  DashboardOverviewDto,
  'pendingPayments' | 'amountDue' | 'overduePayments' | 'overdueAmount'
>;

const UNPAID: InvoiceStatus[] = [
  InvoiceStatus.PENDING,
  InvoiceStatus.PARTIAL,
  InvoiceStatus.OVERDUE,
];

/** The invoices this person can open: those of the school, or of all their children. */
function invoicesOf({ role, tenantId, userId }: DashboardScope): Prisma.InvoiceWhereInput | null {
  if (role === UserRole.SCHOOL_ADMIN) return { tenantId };
  if (role !== UserRole.PARENT) return null;
  return { tenantId, student: { parentRelations: { some: { parentUserId: userId } } } };
}

/** How many invoices, and what is left to pay on them once the payments are taken off. */
async function leftToPay(
  prisma: PrismaService,
  where: Prisma.InvoiceWhereInput,
): Promise<{ count: number; amount: number }> {
  const [billed, paid] = await Promise.all([
    prisma.invoice.aggregate({ where, _count: true, _sum: { amount: true } }),
    prisma.payment.aggregate({ where: { invoice: where }, _sum: { amount: true } }),
  ]);
  const left = new Prisma.Decimal(billed._sum.amount ?? 0).minus(paid._sum.amount ?? 0);
  return { count: billed._count, amount: left.toNumber() };
}

export async function invoiceFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<InvoiceFigures> {
  const invoices = invoicesOf(scope);
  if (!invoices) {
    return { pendingPayments: null, amountDue: null, overduePayments: null, overdueAmount: null };
  }
  const unpaid = { ...invoices, status: { in: UNPAID } };
  // The status says nothing of the date, and an invoice due today is not late yet.
  const late = { ...unpaid, dueDate: { lt: toDateColumn(scope.today) } };
  const [all, overdue] = await Promise.all([leftToPay(prisma, unpaid), leftToPay(prisma, late)]);
  return {
    pendingPayments: all.count,
    amountDue: all.amount,
    overduePayments: overdue.count,
    overdueAmount: overdue.amount,
  };
}
