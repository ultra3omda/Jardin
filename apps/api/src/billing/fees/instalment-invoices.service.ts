import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FeeAssignmentStatus } from '@prisma/client';

import {
  type Family,
  FamilyNoticesService,
} from '../../attendance/classroom/family-notices.service';
import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { groupBy } from '../../imports/educakids/group-by';
import { NotificationFanoutService } from '../../notifications/notification-fanout.service';
import type { InvoicedInstallmentsDto } from './dto/unpaid.dto';
import { holdAssignments } from './held-assignments';
import {
  amountOf,
  FEE_CURRENCY,
  invoicedEvent,
  type InvoicedDay,
  invoiceInstalments,
} from './invoice-instalments';
import { LONG_WRITE } from './long-write';

/** G2 — Turns instalments into invoices, which the families see in their app and pay. */
@Injectable()
export class InstalmentInvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
  ) {}

  /** One instalment, once: a second click is refused and leaves nothing behind. */
  async invoiceOne(
    user: AuthenticatedUser,
    installmentId: string,
    meta: RequestMeta,
  ): Promise<{ invoiceId: string }> {
    const tenantId = schoolOf(user);
    const known = await this.prisma.feeInstallment.findFirst({
      where: { id: installmentId, tenantId },
      select: { id: true },
    });
    if (!known) {
      throw new NotFoundException({
        code: 'INSTALLMENT_NOT_FOUND',
        message: "Cette échéance n'existe plus.",
      });
    }
    const [invoiced] = await this.write(user, [installmentId], meta);
    if (!invoiced) {
      throw new ConflictException({
        code: 'INSTALLMENT_ALREADY_INVOICED',
        message: 'Cette échéance est déjà facturée ou réglée.',
      });
    }
    return { invoiceId: invoiced.invoiceId };
  }

  /** What was already invoiced, paid or taken back in the meantime is skipped, and counted. */
  async invoiceMany(
    user: AuthenticatedUser,
    installmentIds: readonly string[],
    meta: RequestMeta,
  ): Promise<InvoicedInstallmentsDto> {
    const invoiced = await this.write(user, installmentIds, meta);
    const installments = invoiced.reduce((sum, { installmentIds: ids }) => sum + ids.length, 0);
    return {
      invoices: invoiced.length,
      installments,
      amount: amountOf(invoiced),
      skipped: new Set(installmentIds).size - installments,
    };
  }

  private async write(
    user: AuthenticatedUser,
    installmentIds: readonly string[],
    meta: RequestMeta,
  ): Promise<InvoicedDay[]> {
    const tenantId = schoolOf(user);
    const wanted = new Set(installmentIds);
    const invoiced = await this.prisma.$transaction(async (tx) => {
      const held = await holdAssignments(tx, tenantId, {
        status: { not: FeeAssignmentStatus.CANCELLED },
        installments: { some: { id: { in: [...wanted] } } },
      });
      const written = await invoiceInstalments(tx, tenantId, held, wanted);
      if (written.length > 0) await this.audit.record(invoicedEvent(written), user, meta, tx);
      return written;
    }, LONG_WRITE);
    this.tellParents(tenantId, invoiced);
    return invoiced;
  }

  /** One message per parent and pupil, however many invoices. */
  private tellParents(tenantId: string, invoiced: readonly InvoicedDay[]): void {
    const current = invoiced.filter(({ isCurrent }) => isCurrent);
    const byPupil = groupBy(current, ({ studentId }) => studentId);
    this.families.schedule(tenantId, [...byPupil.keys()], (family) =>
      this.tell(tenantId, family, byPupil.get(family.studentId)!),
    );
  }

  private tell(
    tenantId: string,
    { parentUserId, studentName: student }: Family,
    invoices: readonly InvoicedDay[],
  ): Promise<void> {
    const [first] = invoices as readonly [InvoicedDay];
    const total = amountOf(invoices);
    if (invoices.length === 1) {
      return this.fanout.fanoutInvoice(tenantId, parentUserId, {
        student,
        amount: total,
        currency: FEE_CURRENCY,
        invoiceId: first.invoiceId,
      });
    }
    return this.fanout.fanoutInvoices(tenantId, parentUserId, {
      student,
      count: invoices.length,
      total,
      currency: FEE_CURRENCY,
      firstDay: first.dueDate,
      lastDay: invoices.at(-1)!.dueDate,
    });
  }
}
