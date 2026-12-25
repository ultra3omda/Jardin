import { ConflictException, Injectable } from '@nestjs/common';
import { FeeAssignmentStatus, Prisma } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { schoolOf } from '../../attendance/classroom/school-checks';
import { todayAt } from '../../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { type AuditEvent, AuditTrailService } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { cancelInvoices } from '../cancel-invoice';
import type { FeeTakenBackDto, TakeFeeBackDto } from './dto/fee-assignments.dto';
import { cancelHeld, type HeldAssignment } from './held-assignments';
import { holdAlone, holdWithInvoices, type OtherInstalment } from './held-with-invoices';
import { LONG_WRITE } from './long-write';

const NOTHING = new Prisma.Decimal(0);
const ALREADY_TAKEN_BACK: FeeTakenBackDto = { invoices: 0, leftToInvoice: 0, lateToInvoice: 0 };

/** G2 — Takes a fee back from a pupil. */
@Injectable()
export class TakeFeeBackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /**
   * With the invoices it is on when the direction asked for it, all at once or not at all.
   * Refused once something was paid. A second request finds the fee taken back.
   */
  async takeBack(
    user: AuthenticatedUser,
    id: string,
    { withInvoices }: TakeFeeBackDto,
    meta: RequestMeta,
  ): Promise<FeeTakenBackDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      const hold = withInvoices ? holdWithInvoices : holdAlone;
      const { held, invoices, others, missed } = await hold(tx, tenantId, id);
      if (held.status === FeeAssignmentStatus.CANCELLED) return ALREADY_TAKEN_BACK;
      assertNothingPaid(held);
      assertNoOtherInvoice(missed);
      const cancelled = await cancelInvoices(tx, invoices, { isRestDue: others.length > 0 });
      await cancelHeld(tx, tenantId, [held]);
      for (const event of [...cancelled, takenBack(held)]) {
        await this.audit.record(event, user, meta, tx);
      }
      const today = toDateColumn(await todayAt(tx, tenantId));
      return {
        invoices: cancelled.length,
        leftToInvoice: sumOf(others),
        lateToInvoice: sumOf(others.filter(({ dueDate }) => dueDate < today)),
      };
    }, LONG_WRITE);
  }
}

const sumOf = (instalments: readonly OtherInstalment[]): number =>
  instalments.reduce((sum, { amount }) => sum.add(amount), NOTHING).toNumber();

function assertNothingPaid({ installments }: HeldAssignment): void {
  const paid = installments.reduce((sum, { amount, left }) => sum.add(amount).sub(left), NOTHING);
  if (paid.isZero()) return;
  throw new ConflictException({
    code: 'FEE_ASSIGNMENT_PAID',
    message: 'La famille a déjà payé une partie de ce frais : il ne peut plus être retiré.',
    paidAmount: paid.toNumber(),
  });
}

/** A family holds an invoice: it only goes if the direction knew of it. */
function assertNoOtherInvoice(invoiceIds: readonly string[]): void {
  if (invoiceIds.length === 0) return;
  throw new ConflictException({
    code: 'FEE_ASSIGNMENT_INVOICED',
    message:
      'La famille vient de recevoir une facture pour ce frais. Relisez ce qui sera annulé avant de confirmer.',
    invoiceIds,
  });
}

const takenBack = (held: HeldAssignment): AuditEvent => ({
  action: 'fee_assignment.cancelled',
  resource: 'fee_assignment',
  metadata: {
    assignmentId: held.id,
    studentId: held.studentId,
    feeTypeId: held.feeTypeId,
    feeName: held.feeType.name,
    schoolYear: held.schoolYear,
    totalAmount: held.totalAmount.toNumber(),
  },
});
