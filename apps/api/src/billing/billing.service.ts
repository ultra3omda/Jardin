import { Injectable } from '@nestjs/common';

import { todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { childrenOf } from '../students/student-visibility';
import { schoolFigures } from './invoice-figures';
import { invoiceNotFound } from './invoice-lock';
import { invoicesMatching } from './invoice-queries';
import { INVOICE_DETAIL, toInvoiceDetail, toInvoiceResponse } from './invoice-response';

import type {
  BillingDashboardStatsDto,
  InvoiceResponseDto,
  ListInvoicesResponseDto,
} from './dto/billing.dto';
import type { InvoiceQueryDto } from './dto/invoice-query.dto';

const DEFAULT_PAGE_SIZE = 20;

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  // ───── Queries ─────

  /** The invoices of the children of a parent. */
  async myInvoices(user: AuthenticatedUser): Promise<ListInvoicesResponseDto> {
    if (!user.tenantId) return { items: [], total: 0, page: 1, pageSize: 0 };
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
      pageSize: invoices.length,
    };
  }

  async findAll(tenantId: string, query: InvoiceQueryDto): Promise<ListInvoicesResponseDto> {
    const { page = 1, pageSize = DEFAULT_PAGE_SIZE } = query;
    const today = await todayAt(this.prisma, tenantId);
    const where = await invoicesMatching(this.prisma, tenantId, query, today);
    const [invoices, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: INVOICE_DETAIL,
        orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return {
      items: invoices.map((invoice) => toInvoiceResponse(invoice, today)),
      total,
      page,
      pageSize,
    };
  }

  async findOne(tenantId: string, id: string): Promise<InvoiceResponseDto> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: INVOICE_DETAIL,
    });
    if (!invoice) throw invoiceNotFound();
    return toInvoiceDetail(this.prisma, invoice, await todayAt(this.prisma, tenantId));
  }

  // ───── Dashboard Stats ─────

  async getDashboardStats(tenantId: string): Promise<BillingDashboardStatsDto> {
    return schoolFigures(this.prisma, tenantId, await todayAt(this.prisma, tenantId));
  }
}
