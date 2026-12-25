import { UserRole, type Prisma } from '@prisma/client';

import { openInvoices } from '../../billing/invoice-figures';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { DashboardScope } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

type InvoiceFigures = Pick<
  DashboardOverviewDto,
  'pendingPayments' | 'amountDue' | 'overduePayments' | 'overdueAmount'
>;

/** The invoices this person can open: those of the school, or of all their children. */
function invoicesOf({
  role,
  tenantId,
  userId,
}: DashboardScope): (Prisma.InvoiceWhereInput & { tenantId: string }) | null {
  if (role === UserRole.SCHOOL_ADMIN) return { tenantId };
  if (role !== UserRole.PARENT) return null;
  return { tenantId, student: { parentRelations: { some: { parentUserId: userId } } } };
}

export async function invoiceFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<InvoiceFigures> {
  const invoices = invoicesOf(scope);
  if (!invoices) {
    return { pendingPayments: null, amountDue: null, overduePayments: null, overdueAmount: null };
  }
  const { unpaid, late } = await openInvoices(prisma, invoices, scope.today);
  return {
    pendingPayments: unpaid.count,
    amountDue: unpaid.balance.toNumber(),
    overduePayments: late.count,
    overdueAmount: late.balance.toNumber(),
  };
}
