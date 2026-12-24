import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, UserRole } from '@prisma/client';

import { todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { childrenOf } from '../students/student-visibility';
import { InvoicePdfService } from './invoice-pdf.service';
import { schoolFigures } from './invoice-figures';
import { invoicesMatching } from './invoice-queries';
import { INVOICE_DETAIL, toInvoiceDetail, toInvoiceResponse } from './invoice-response';

const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  PENDING: 'En attente',
  PARTIAL: 'Partiellement payée',
  PAID: 'Payée',
  OVERDUE: 'En retard',
  CANCELLED: 'Annulée',
};
import type {
  BillingDashboardStatsDto,
  InvoiceResponseDto,
  ListInvoicesResponseDto,
} from './dto/billing.dto';
import type { InvoiceQueryDto } from './dto/invoice-query.dto';

const DEFAULT_PAGE_SIZE = 20;

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invoicePdf: InvoicePdfService,
  ) {}

  // ───── PDF ─────

  /**
   * Render a branded invoice PDF. SCHOOL_ADMIN can fetch any invoice in their
   * tenant; a PARENT may only fetch an invoice billed to one of their own
   * children (tenant-scoped + ownership-checked).
   */
  async getInvoicePdf(tenantId: string, id: string, user: AuthenticatedUser): Promise<Buffer> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: {
        items: true,
        payments: true,
        student: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!invoice) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });

    if (user.role === UserRole.PARENT) {
      const isOwnChild =
        invoice.studentId !== null &&
        (await this.prisma.parentStudent.count({
          where: { tenantId, parentUserId: user.id, studentId: invoice.studentId },
        })) > 0;
      if (!isOwnChild) throw new ForbiddenException({ code: 'NOT_YOUR_INVOICE' });
    }

    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId },
      select: { name: true },
    });

    const total = Number(invoice.amount);
    const paidTotal = invoice.payments.reduce((s, p) => s + Number(p.amount), 0);
    const billedToName = invoice.student
      ? `${invoice.student.firstName} ${invoice.student.lastName}`.trim()
      : null;

    return this.invoicePdf.render({
      schoolName: tenant?.name ?? 'Établissement',
      invoiceNumber: `FAC-${invoice.id.slice(-8).toUpperCase()}`,
      title: invoice.title,
      statusLabel: INVOICE_STATUS_LABELS[invoice.status],
      currency: invoice.currency,
      issueDate: invoice.createdAt.toISOString(),
      dueDate: invoice.dueDate.toISOString(),
      billedToName,
      items: invoice.items.map((it) => ({
        label: it.label,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice),
        amount: Number(it.amount),
      })),
      total,
      paidTotal,
      balance: Math.max(0, total - paidTotal),
      notes: invoice.notes,
      generatedAt: new Date().toISOString(),
    });
  }

  // ───── Queries ─────

  /** The invoices of the children of a parent. */
  async myInvoices(user: AuthenticatedUser): Promise<ListInvoicesResponseDto> {
    if (!user.tenantId) return { items: [], total: 0, page: 1, limit: 0 };
    const invoices = await this.prisma.invoice.findMany({
      where: { tenantId: user.tenantId, student: childrenOf(user.id) },
      include: INVOICE_DETAIL,
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    });
    const today = await todayAt(this.prisma, user.tenantId);
    return {
      items: invoices.map((invoice) => toInvoiceResponse(invoice, today)),
      total: invoices.length,
      page: 1,
      limit: invoices.length,
    };
  }

  async findAll(tenantId: string, query: InvoiceQueryDto): Promise<ListInvoicesResponseDto> {
    const { page = 1, limit = DEFAULT_PAGE_SIZE } = query;
    const today = await todayAt(this.prisma, tenantId);
    const where = invoicesMatching(tenantId, query, today);
    const [invoices, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: INVOICE_DETAIL,
        orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return {
      items: invoices.map((invoice) => toInvoiceResponse(invoice, today)),
      total,
      page,
      limit,
    };
  }

  async findOne(tenantId: string, id: string): Promise<InvoiceResponseDto> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: INVOICE_DETAIL,
    });
    if (!invoice) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });
    return toInvoiceDetail(this.prisma, invoice, await todayAt(this.prisma, tenantId));
  }

  // ───── Dashboard Stats ─────

  async getDashboardStats(tenantId: string): Promise<BillingDashboardStatsDto> {
    return schoolFigures(this.prisma, tenantId, await todayAt(this.prisma, tenantId));
  }
}
