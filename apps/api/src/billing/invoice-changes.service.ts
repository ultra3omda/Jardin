import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, type Prisma, StudentStatus } from '@prisma/client';

import { fromDateColumn, toDateColumn } from '../attendance/classroom/calendar-day';
import { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import { schoolOf } from '../attendance/classroom/school-checks';
import { todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { STUDENT_NOT_FOUND } from '../students/student-visibility';
import type { InvoiceResponseDto } from './dto/billing.dto';
import type { CreateInvoiceDto, UpdateInvoiceDto } from './dto/invoice-input.dto';
import { syncInstallmentsWithInvoice } from './fees/installment-ledger';
import { lockInvoice } from './invoice-lock';
import { tellInvoiceCancelled } from './invoice-notices';
import { INVOICE_DETAIL, type InvoiceWithDetail, toInvoiceDetail } from './invoice-response';
import { createInvoice } from './invoice-writer';
import { assertNotCancelled } from './payment-rules';

/** What the direction writes on an invoice, besides the payments it receives. */
@Injectable()
export class InvoiceChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
  ) {}

  async create(
    user: AuthenticatedUser,
    dto: CreateInvoiceDto,
    meta: RequestMeta,
  ): Promise<InvoiceResponseDto> {
    const tenantId = schoolOf(user);
    const isForFamily = !!dto.studentId && (await this.isCurrentStudent(tenantId, dto.studentId));

    const invoice = await this.prisma.$transaction(async (tx) => {
      const created = await createInvoice(tx, {
        tenantId,
        studentId: dto.studentId ?? null,
        title: dto.title.trim(),
        dueDate: toDateColumn(dto.dueDate),
        notes: dto.notes ?? null,
        lines: dto.items.map((item) => ({ ...item, label: item.label.trim() })),
      });
      const event = { action: 'invoice.created', resource: 'invoice', metadata: factsOf(created) };
      await this.audit.record(event, user, meta, tx);
      return created;
    });

    if (isForFamily) this.tellParents(invoice);
    return this.describe(invoice);
  }

  /**
   * Moves the due date, or changes the notes. The rest of an invoice does not change.
   * What it bills moves with it: a family given more time is neither listed among the
   * unpaid fees nor reminded.
   */
  async update(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateInvoiceDto,
    meta: RequestMeta,
  ): Promise<InvoiceResponseDto> {
    const tenantId = schoolOf(user);
    const invoice = await this.prisma.$transaction(async (tx) => {
      const before = await lockInvoice(tx, tenantId, id);
      assertNotCancelled(before);
      const { notes } = dto;
      const dueDate = dto.dueDate === undefined ? undefined : toDateColumn(dto.dueDate);
      const changes = describeChanges(
        { dueDate: fromDateColumn(before.dueDate), notes: before.notes },
        { dueDate: dueDate && fromDateColumn(dueDate), notes },
        { show: ['dueDate'], hide: ['notes'] },
      );
      if (changes.fields.length === 0) return before;
      await this.audit.record(
        {
          action: 'invoice.updated',
          resource: 'invoice',
          metadata: { ...nameOf(before), ...changes },
        },
        user,
        meta,
        tx,
      );
      if (changes.fields.includes('dueDate')) {
        await tx.feeInstallment.updateMany({
          where: { tenantId, invoiceId: id },
          data: { dueDate },
        });
      }
      return tx.invoice.update({
        where: { id },
        data: { dueDate, notes },
        include: INVOICE_DETAIL,
      });
    });
    return this.describe(invoice);
  }

  /**
   * Cancels an invoice on which nothing was received, frees its instalments and
   * tells the parents. A second request finds it cancelled and does nothing.
   */
  async cancel(user: AuthenticatedUser, id: string, meta: RequestMeta): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const invoice = await lockInvoice(tx, tenantId, id);
      if (invoice.status === InvoiceStatus.CANCELLED) return;
      if (invoice.payments.length > 0) {
        throw new ConflictException({
          code: 'INVOICE_HAS_PAYMENTS',
          message: "Des paiements sont enregistrés sur cette facture. Annulez-les d'abord.",
        });
      }
      await syncInstallmentsWithInvoice(tx, { tenantId, invoiceId: id, state: 'CANCELLED' });
      await tx.invoice.update({
        where: { id },
        data: { status: InvoiceStatus.CANCELLED, paidAt: null },
      });
      await tellInvoiceCancelled(tx, invoice);
      await this.audit.record(
        {
          action: 'invoice.cancelled',
          resource: 'invoice',
          metadata: { ...factsOf(invoice), statusBefore: invoice.status },
        },
        user,
        meta,
        tx,
      );
    });
  }

  private tellParents({ id, tenantId, studentId, amount, currency }: InvoiceWithDetail): void {
    if (!studentId) return;
    this.families.schedule(tenantId, [studentId], ({ parentUserId, studentName }) =>
      this.fanout.fanoutInvoice(tenantId, parentUserId, {
        student: studentName,
        amount: amount.toNumber(),
        currency,
        invoiceId: id,
      }),
    );
  }

  /** Someone who left can still owe money; their family is no longer written to. */
  private async isCurrentStudent(tenantId: string, id: string): Promise<boolean> {
    const student = await this.prisma.student.findFirst({
      where: { id, tenantId, deletedAt: null },
      select: { status: true },
    });
    if (!student) throw new NotFoundException(STUDENT_NOT_FOUND);
    return student.status === StudentStatus.ACTIVE;
  }

  private async describe(invoice: InvoiceWithDetail): Promise<InvoiceResponseDto> {
    return toInvoiceDetail(this.prisma, invoice, await todayAt(this.prisma, invoice.tenantId));
  }
}

/** What the journal keeps of an invoice. */
function factsOf(invoice: InvoiceWithDetail): Prisma.InputJsonObject {
  const { title, amount, dueDate } = invoice;
  return {
    ...nameOf(invoice),
    title,
    amount: amount.toNumber(),
    dueDate: fromDateColumn(dueDate),
  };
}

/** Which one it is, for whoever reads the journal. */
const nameOf = ({ id: invoiceId, number: invoiceNumber, studentId }: InvoiceWithDetail) => ({
  invoiceId,
  invoiceNumber,
  studentId,
});
