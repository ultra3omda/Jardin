import { takesCashOf } from '@ecole-saas/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import {
  type CashMovement,
  CashMovementKind,
  type CashRegisterSession,
  CashSessionStatus,
  type Prisma,
} from '@prisma/client';

import { waitForTurn } from '../attendance/classroom/turn';

/**
 * Nobody else can open, close or fill the till of the school until the end of
 * the transaction: the count of a closing always holds every line of it. One order
 * for everybody, so that nobody waits in a circle: what the money is for (an invoice,
 * an expense), then the till, then the fees.
 */
const waitForTill = (tx: Prisma.TransactionClient, tenantId: string): Promise<void> =>
  waitForTurn(tx, `till:${tenantId}`);

/** The till where the money of today goes, or null when none is open. */
export function findOpenTill(
  db: Pick<Prisma.TransactionClient, 'cashRegisterSession'>,
  tenantId: string,
): Promise<CashRegisterSession | null> {
  return db.cashRegisterSession.findFirst({
    where: { tenantId, status: CashSessionStatus.OPEN },
    orderBy: { openedAt: 'desc' },
  });
}

/** The same, held by the caller until the end of its transaction. */
export async function takeOpenTill(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<CashRegisterSession | null> {
  await waitForTill(tx, tenantId);
  return findOpenTill(tx, tenantId);
}

/** The open till, when it takes the cash of that day: see `takesCashOf`. */
export async function takeTillFor(
  tx: Prisma.TransactionClient,
  tenantId: string,
  { day, timeZone }: { day: string; timeZone: string },
): Promise<CashRegisterSession | null> {
  const till = await takeOpenTill(tx, tenantId);
  return till && takesCashOf(day, till.openedAt, timeZone) ? till : null;
}

export const TILL_NOT_FOUND = {
  code: 'CASH_SESSION_NOT_FOUND',
  message: 'Cette caisse est introuvable.',
};

/** A till given by its id, held by the caller, and refused once it is closed. */
export async function takeTill(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<CashRegisterSession> {
  await waitForTill(tx, tenantId);
  const till = await tx.cashRegisterSession.findFirst({ where: { id, tenantId } });
  if (!till) throw new NotFoundException(TILL_NOT_FOUND);
  if (till.status === CashSessionStatus.CLOSED) {
    throw new ConflictException({
      code: 'CASH_SESSION_CLOSED',
      message: 'Cette caisse est déjà clôturée.',
    });
  }
  return till;
}

export interface TillLine {
  tenantId: string;
  sessionId: string;
  kind: CashMovementKind;
  amount: Prisma.Decimal | number;
  label: string;
  /** Who took the money, or gave it. */
  createdById: string;
  paymentId?: string;
  expenseId?: string;
}

/** Writes a line in a till that the caller holds: see `takeOpenTill`. */
export function addTillLine(tx: Prisma.TransactionClient, line: TillLine): Promise<CashMovement> {
  return tx.cashMovement.create({ data: { id: createId(), ...line } });
}

interface TakenBack {
  tenantId: string;
  /** What the line was written for: a payment that is undone, or an expense that is deleted. */
  origin: { paymentId: string } | { expenseId: string };
  /** What the opposite line says, when one is needed. */
  label: string;
  takenBackById: string;
}

/**
 * Takes back what a payment or an expense did to a till, and gives the line that went or
 * the one that was written. A line leaves the till that is still open. A till that was
 * counted and closed is not touched: the same money goes the other way in the one that is
 * open now, and nothing is taken back while there is none.
 */
export async function takeBackLine(
  tx: Prisma.TransactionClient,
  { tenantId, origin, label, takenBackById }: TakenBack,
): Promise<CashMovement | null> {
  // Held while the line is read: a closing that is counting it comes before or after.
  const today = await takeOpenTill(tx, tenantId);
  const line = await tx.cashMovement.findFirst({
    where: { tenantId, ...origin },
    include: { session: { select: { status: true } } },
  });
  if (!line) return null;
  if (line.session.status === CashSessionStatus.OPEN) {
    return tx.cashMovement.delete({ where: { id: line.id } });
  }
  if (!today) {
    throw new ConflictException({
      code: 'NO_OPEN_TILL',
      message:
        'Ces espèces ont été comptées dans une caisse déjà clôturée. Ouvrez une caisse, puis recommencez.',
    });
  }
  return addTillLine(tx, {
    tenantId,
    sessionId: today.id,
    kind:
      line.kind === CashMovementKind.INCOME ? CashMovementKind.EXPENSE : CashMovementKind.INCOME,
    amount: line.amount,
    label,
    createdById: takenBackById,
    ...origin,
  });
}
