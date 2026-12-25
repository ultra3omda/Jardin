import { formatMoney } from '@ecole-saas/shared';
import { ConflictException } from '@nestjs/common';
import { FeeAssignmentStatus, InvoiceStatus, Prisma } from '@prisma/client';

import { fromDateColumn, toDateColumn } from '../../attendance/classroom/calendar-day';
import { todayAt } from '../../attendance/classroom/school-clock';
import type { OpenBalanceChoice } from './dto/open-balance.dto';
import {
  cancelHeld,
  type HeldAssignment,
  type HeldInstalment,
  holdAssignments,
} from './held-assignments';
import { refreshAssignmentStatus } from './installment-ledger';
import type { TakenBackFee } from './returning-fees';

interface Leaving {
  tenantId: string;
  studentId: string;
  choice?: OpenBalanceChoice;
}

export interface OpenBalance {
  /** Invoiced, or past due. */
  due: number;
  /** Neither invoiced nor due yet: it may be taken back. */
  upcoming: number;
}

export interface SettledBalance extends OpenBalance {
  /** What was cancelled, when something was: `giveBackFees` returns it. */
  takenBack?: TakenBackFee[];
}

const NOTHING = new Prisma.Decimal(0);

/**
 * Settles what a pupil owes in the transaction that archives them. Refused with the
 * amounts while nobody has chosen, so that a debt is neither lost nor kept unseen.
 * What was invoiced or is late always stays. Null for a pupil who owes nothing.
 */
export async function settleOpenBalance(
  tx: Prisma.TransactionClient,
  { tenantId, studentId, choice }: Leaving,
): Promise<SettledBalance | null> {
  const held = await holdAssignments(tx, tenantId, {
    studentId,
    status: { not: FeeAssignmentStatus.CANCELLED },
  });
  const today = toDateColumn(await todayAt(tx, tenantId));
  const isUpcoming = ({ isFree, dueDate }: HeldInstalment) => isFree && dueDate >= today;
  const free = held.flatMap(({ installments }) => installments).filter(({ isFree }) => isFree);
  const upcoming = leftOn(free.filter(isUpcoming));
  const late = leftOn(free).sub(upcoming);
  const due = late.add(await leftOnInvoices(tx, tenantId, studentId));
  if (due.isZero() && upcoming.isZero()) return null;

  const balance = { due: due.toNumber(), upcoming: upcoming.toNumber() };
  if (!choice) throw stillOwes(balance);
  if (choice === 'keep' || upcoming.isZero()) return balance;
  return { ...balance, takenBack: await takeBack(tx, tenantId, held, isUpcoming) };
}

const leftOn = (instalments: readonly HeldInstalment[]): Prisma.Decimal =>
  instalments.reduce((sum, { left }) => sum.add(left), NOTHING);

/** An invoice marked paid without a payment, by an import or in the past, is settled. */
async function leftOnInvoices(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
): Promise<Prisma.Decimal> {
  const invoices = await tx.invoice.findMany({
    where: {
      tenantId,
      studentId,
      status: { notIn: [InvoiceStatus.PAID, InvoiceStatus.CANCELLED] },
    },
    select: { amount: true, payments: { select: { amount: true } } },
  });
  return invoices.reduce((sum, { amount, payments }) => {
    const received = payments.reduce((paid, payment) => paid.add(payment.amount), NOTHING);
    return sum.add(Prisma.Decimal.max(NOTHING, amount.sub(received)));
  }, NOTHING);
}

async function takeBack(
  tx: Prisma.TransactionClient,
  tenantId: string,
  held: readonly HeldAssignment[],
  isUpcoming: (instalment: HeldInstalment) => boolean,
): Promise<TakenBackFee[]> {
  const takenBack: TakenBackFee[] = [];
  for (const assignment of held) {
    const removed = assignment.installments.filter(isUpcoming);
    if (removed.length > 0) takenBack.push(await takeBackFrom(tx, tenantId, assignment, removed));
  }
  return takenBack;
}

/** An assignment of which nothing is left is cancelled, and keeps its total. */
async function takeBackFrom(
  tx: Prisma.TransactionClient,
  tenantId: string,
  assignment: HeldAssignment,
  removed: readonly HeldInstalment[],
): Promise<TakenBackFee> {
  const { id, feeTypeId, feeType, installments, totalAmount } = assignment;
  const isWhole = removed.length === installments.length;
  const total = isWhole ? NOTHING : totalAmount.sub(leftOn(removed));
  if (isWhole) {
    await cancelHeld(tx, tenantId, [assignment]);
  } else {
    await tx.feeInstallment.deleteMany({
      where: { tenantId, id: { in: removed.map((instalment) => instalment.id) } },
    });
    await tx.feeAssignment.updateMany({
      where: { id, tenantId },
      data: { totalAmount: total },
    });
    await refreshAssignmentStatus(tx, tenantId, id);
  }
  return {
    assignmentId: id,
    feeTypeId,
    feeName: feeType.name,
    totalAmount: total.toNumber(),
    installments: removed.map(({ label, dueDate, amount }) => ({
      label,
      dueDate: fromDateColumn(dueDate),
      amount: amount.toNumber(),
    })),
  };
}

/** The site and the app ask in their own words: only an app that was not updated shows this text. */
function stillOwes({ due, upcoming }: OpenBalance): ConflictException {
  const amounts = [
    due > 0 && `${formatMoney(due)} à régler`,
    upcoming > 0 && `${formatMoney(upcoming)} à venir`,
  ].filter(Boolean);
  return new ConflictException({
    code: 'STUDENT_HAS_OPEN_BALANCE',
    message: `Il reste ${amounts.join(' et ')}. Pour choisir ce que devient cette somme, archivez depuis le site ou mettez l'application à jour.`,
    due,
    upcoming,
  });
}
