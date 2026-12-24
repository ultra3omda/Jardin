import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { InvoiceStatus, Prisma, UserRole } from '@prisma/client';

import { todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { childrenOf } from '../students/student-visibility';
import { syncInstallmentsWithInvoice, type InvoiceState } from './fees/installment-ledger';
import { InvoicePdfService } from './invoice-pdf.service';
import { schoolFigures } from './invoice-figures';
import { invoicesMatching } from './invoice-queries';
import { INVOICE_DETAIL, toInvoiceResponse } from './invoice-response';
import { createInvoice } from './invoice-writer';

const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  PENDING: 'En attente',
  PARTIAL: 'Partiellement payée',
  PAID: 'Payée',
  OVERDUE: 'En retard',
  CANCELLED: 'Annulée',
};

/** What the state of an invoice means for the fee instalments it was made from. */
const INSTALLMENT_STATE: Record<InvoiceStatus, InvoiceState> = {
  PENDING: 'OPEN',
  PARTIAL: 'OPEN',
  OVERDUE: 'OPEN',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
};
import type {
  BillingDashboardStatsDto,
  CreateInvoiceDto,
  InvoiceResponseDto,
  ListInvoicesResponseDto,
  RecordPaymentDto,
  UpdateInvoiceDto,
} from './dto/billing.dto';
import type { InvoiceQueryDto } from './dto/invoice-query.dto';

const DEFAULT_PAGE_SIZE = 20;

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly invoicePdf: InvoicePdfService,
    private readonly tenantContext: TenantContextService,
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
    return toInvoiceResponse(invoice, await todayAt(this.prisma, tenantId));
  }

  // ───── Mutations ─────

  async create(tenantId: string, dto: CreateInvoiceDto): Promise<InvoiceResponseDto> {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException({ code: 'INVOICE_ITEMS_REQUIRED' });
    }

    if (dto.studentId) {
      const student = await this.prisma.student.findFirst({
        where: { id: dto.studentId, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!student) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    }

    const created = await this.prisma.$transaction((tx) =>
      createInvoice(tx, {
        tenantId,
        studentId: dto.studentId ?? null,
        title: dto.title,
        currency: dto.currency,
        dueDate: new Date(dto.dueDate),
        notes: dto.notes,
        lines: dto.items,
      }),
    );

    // V10 — notify the student's parents of the new invoice. Fire-and-forget.
    if (dto.studentId) {
      const notifyStudentId = dto.studentId;
      this.tenantContext.runDetached(() =>
        this.fanoutInvoiceNotification(tenantId, notifyStudentId, Number(created.amount)),
      );
    }

    return toInvoiceResponse(created, await todayAt(this.prisma, tenantId));
  }

  async update(tenantId: string, id: string, dto: UpdateInvoiceDto): Promise<InvoiceResponseDto> {
    const existing = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });

    const paidAt =
      dto.status === InvoiceStatus.PAID && existing.paidAt === null
        ? new Date()
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.status !== undefined) {
        await syncInstallmentsWithInvoice(tx, {
          tenantId,
          invoiceId: id,
          state: INSTALLMENT_STATE[dto.status],
        });
      }
      return tx.invoice.update({
        where: { id },
        data: {
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.dueDate !== undefined ? { dueDate: new Date(dto.dueDate) } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(paidAt !== undefined ? { paidAt } : {}),
        },
        include: INVOICE_DETAIL,
      });
    });

    return toInvoiceResponse(updated, await todayAt(this.prisma, tenantId));
  }

  async recordPayment(
    tenantId: string,
    invoiceId: string,
    dto: RecordPaymentDto,
  ): Promise<InvoiceResponseDto> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { payments: true },
    });
    if (!invoice) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });

    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestException({ code: 'INVOICE_CANCELLED' });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const paymentId = createId();
      await tx.payment.create({
        data: {
          id: paymentId,
          invoiceId,
          amount: new Prisma.Decimal(dto.amount),
          method: dto.method,
          reference: dto.reference ?? null,
          notes: dto.notes ?? null,
        },
      });

      // G1 — encaissement espèce rattaché à la session de caisse ouverte (si présente).
      // Attribué à l'ouvreur de la caisse (recordPayment n'a pas l'utilisateur courant).
      if (dto.method === 'cash') {
        const session = await tx.cashRegisterSession.findFirst({
          where: { tenantId, status: 'OPEN' },
        });
        if (session) {
          await tx.cashMovement.create({
            data: {
              id: createId(),
              tenantId,
              sessionId: session.id,
              kind: 'INCOME',
              amount: new Prisma.Decimal(dto.amount),
              label: 'Encaissement facture',
              paymentId,
              createdById: session.openedById,
            },
          });
          await tx.payment.update({
            where: { id: paymentId },
            data: { cashSessionId: session.id },
          });
        }
      }

      // Recalculate total paid (existing payments + new payment)
      const existingPaidSum = invoice.payments.reduce(
        (sum, p) => sum.add(p.amount),
        new Prisma.Decimal(0),
      );
      const newTotalPaid = existingPaidSum.add(new Prisma.Decimal(dto.amount));
      const invoiceAmount = invoice.amount;

      let newStatus: InvoiceStatus;
      let paidAt: Date | null = invoice.paidAt;

      if (newTotalPaid.greaterThanOrEqualTo(invoiceAmount)) {
        newStatus = InvoiceStatus.PAID;
        paidAt = paidAt ?? new Date();
      } else {
        newStatus = InvoiceStatus.PARTIAL;
      }
      await syncInstallmentsWithInvoice(tx, {
        tenantId,
        invoiceId,
        state: INSTALLMENT_STATE[newStatus],
      });

      return tx.invoice.update({
        where: { id: invoiceId },
        data: { status: newStatus, paidAt },
        include: INVOICE_DETAIL,
      });
    });

    return toInvoiceResponse(updated, await todayAt(this.prisma, tenantId));
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const existing = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });

    await this.prisma.$transaction(async (tx) => {
      await syncInstallmentsWithInvoice(tx, { tenantId, invoiceId: id, state: 'CANCELLED' });
      await tx.invoice.update({ where: { id }, data: { status: InvoiceStatus.CANCELLED } });
    });
  }

  // ───── Dashboard Stats ─────

  async getDashboardStats(tenantId: string): Promise<BillingDashboardStatsDto> {
    return schoolFigures(this.prisma, tenantId, await todayAt(this.prisma, tenantId));
  }

  // ───── Notices ─────

  /**
   * V10 — Fan-out an invoice notification to each parent of the billed student.
   * Fire-and-forget; never blocks invoice creation.
   */
  private async fanoutInvoiceNotification(
    tenantId: string,
    studentId: string,
    amount: number,
  ): Promise<void> {
    const parents = await this.prisma.parentStudent.findMany({
      where: { tenantId, studentId },
      select: { parentUserId: true },
    });
    if (parents.length === 0) return;
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: { firstName: true, lastName: true },
    });
    if (!student) return;
    const studentName = `${student.firstName} ${student.lastName}`.trim();
    await Promise.allSettled(
      parents.map((p) =>
        this.fanout.fanoutInvoice(tenantId, p.parentUserId, studentName, amount),
      ),
    );
  }
}
