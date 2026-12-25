import { ConflictException, Injectable } from '@nestjs/common';
import { FeeAssignmentStatus, Prisma } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { type AuditEvent, AuditTrailService } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { cancelInvoice } from '../cancel-invoice';
import { lockInvoice } from '../invoice-lock';
import type { InvoiceWithDetail } from '../invoice-response';
import type { TakeFeeBackDto } from './dto/fee-assignments.dto';
import { cancelHeld, type HeldAssignment, holdAssignment } from './held-assignments';
import { lockAssignments } from './installment-ledger';
import { LONG_WRITE } from './long-write';

/** Beyond that, somebody is invoicing the same fee over and over: they had better talk. */
const MOST_TRIES = 3;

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
  ): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const { held, invoices } = await (withInvoices ? holdWithInvoices : holdAlone)(
        tx,
        tenantId,
        id,
      );
      if (held.status === FeeAssignmentStatus.CANCELLED) return;
      assertNothingPaid(held);
      assertNoOtherInvoice({ held, invoices });
      for (const invoice of invoices) {
        const cancelled = await cancelInvoice(tx, invoice);
        if (cancelled) await this.audit.record(cancelled, user, meta, tx);
      }
      await cancelHeld(tx, tenantId, [held]);
      await this.audit.record(takenBack(held), user, meta, tx);
    }, LONG_WRITE);
  }
}

/** A fee, and the invoices that are held with it. */
interface Held {
  held: HeldAssignment;
  invoices: InvoiceWithDetail[];
}

async function holdAlone(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<Held> {
  return { held: await holdAssignment(tx, tenantId, id, { mayBeCancelled: true }), invoices: [] };
}

/**
 * An invoice may be born after they were looked for and before the fee is held. It is too late to
 * hold that one then, since the invoices come first: everything is let go, and looked for again.
 *
 * A savepoint, and not one transaction after the other: a request may already be in one, and only
 * this lets go of what is held.
 */
async function holdWithInvoices(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<Held> {
  await tx.$executeRaw`SAVEPOINT nothing_held`;
  for (let tries = 1; ; tries += 1) {
    const invoices = await holdInvoicesOf(tx, tenantId, id);
    const { held } = await holdAlone(tx, tenantId, id);
    if (tries === MOST_TRIES || othersThan(invoices, held).length === 0) return { held, invoices };
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT nothing_held`;
  }
}

/** The invoices of a fee that are not among these. */
function othersThan(
  known: readonly InvoiceWithDetail[],
  { installments }: HeldAssignment,
): string[] {
  const standing = new Set(installments.flatMap(({ invoiceId }) => invoiceId ?? []));
  for (const { id } of known) standing.delete(id);
  return [...standing];
}

/**
 * The invoices a fee is on, with all the fees they bill: nobody changes them until the end of the
 * transaction. One order for everybody, the invoices first: whoever records a payment meanwhile
 * waits, and nobody waits in a circle.
 */
async function holdInvoicesOf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  assignmentId: string,
): Promise<InvoiceWithDetail[]> {
  const billed = await tx.feeInstallment.findMany({
    where: { tenantId, assignmentId },
    select: { invoiceId: true },
  });
  const invoiceIds = [...new Set(billed.flatMap(({ invoiceId }) => invoiceId ?? []))].sort();
  const invoices: InvoiceWithDetail[] = [];
  for (const invoiceId of invoiceIds) invoices.push(await lockInvoice(tx, tenantId, invoiceId));

  const together = await tx.feeInstallment.findMany({
    where: { tenantId, invoiceId: { in: invoiceIds } },
    select: { assignmentId: true },
  });
  const fees = new Set([assignmentId, ...together.map((instalment) => instalment.assignmentId)]);
  await lockAssignments(tx, tenantId, [...fees]);
  return invoices;
}

function assertNothingPaid({ installments }: HeldAssignment): void {
  const paid = installments.reduce(
    (sum, { amount, left }) => sum.add(amount).sub(left),
    new Prisma.Decimal(0),
  );
  if (paid.isZero()) return;
  throw new ConflictException({
    code: 'FEE_ASSIGNMENT_PAID',
    message: 'La famille a déjà payé une partie de ce frais. Modifiez plutôt son montant.',
    paidAmount: paid.toNumber(),
  });
}

/** A family holds an invoice: it only goes if the direction knew of it. */
function assertNoOtherInvoice({ held, invoices }: Held): void {
  const invoiceIds = othersThan(invoices, held);
  if (invoiceIds.length === 0) return;
  throw new ConflictException({
    code: 'FEE_ASSIGNMENT_INVOICED',
    message: "La famille a reçu une facture pour ce frais. Annulez d'abord la facture.",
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
