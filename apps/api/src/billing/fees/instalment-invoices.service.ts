import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FeeAssignmentStatus, Prisma } from '@prisma/client';

import { FamilyNoticesService } from '../../attendance/classroom/family-notices.service';
import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NotificationFanoutService } from '../../notifications/notification-fanout.service';
import type { InvoicedInstallmentsDto } from './dto/unpaid.dto';
import { holdAssignments } from './held-assignments';
import { type InvoicedPupil, invoiceInstalments } from './invoice-instalments';
import { LONG_WRITE } from './long-write';

const sumOf = (invoiced: readonly InvoicedPupil[]): number =>
  invoiced.reduce((sum, { amount }) => sum.add(amount), new Prisma.Decimal(0)).toNumber();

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
      amount: sumOf(invoiced),
      skipped: new Set(installmentIds).size - installments,
    };
  }

  private async write(
    user: AuthenticatedUser,
    installmentIds: readonly string[],
    meta: RequestMeta,
  ): Promise<InvoicedPupil[]> {
    const tenantId = schoolOf(user);
    const wanted = new Set(installmentIds);
    const invoiced = await this.prisma.$transaction(async (tx) => {
      const held = await holdAssignments(tx, tenantId, {
        status: { not: FeeAssignmentStatus.CANCELLED },
        installments: { some: { id: { in: [...wanted] } } },
      });
      const written = await invoiceInstalments(tx, tenantId, held, wanted);
      if (written.length > 0) {
        const metadata = {
          invoiceIds: written.map(({ invoiceId }) => invoiceId),
          installmentIds: written.flatMap((pupil) => pupil.installmentIds),
          amount: sumOf(written),
        };
        const event = { action: 'fee.invoiced', resource: 'fee_installment', metadata };
        await this.audit.record(event, user, meta, tx);
      }
      return written;
    }, LONG_WRITE);
    this.tellParents(tenantId, invoiced);
    return invoiced;
  }

  private tellParents(tenantId: string, invoiced: readonly InvoicedPupil[]): void {
    const amounts = new Map(
      invoiced
        .filter(({ isCurrent }) => isCurrent)
        .map(({ studentId, amount }) => [studentId, amount.toNumber()]),
    );
    this.families.schedule(
      tenantId,
      [...amounts.keys()],
      ({ parentUserId, studentId, studentName }) =>
        this.fanout.fanoutInvoice(tenantId, parentUserId, studentName, amounts.get(studentId)!),
    );
  }
}
