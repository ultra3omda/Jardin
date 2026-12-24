import { ConflictException, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import {
  type CashMovementKind,
  type CashRegisterSession,
  CashSessionStatus,
  type Prisma,
} from '@prisma/client';

import { waitForTurn } from '../attendance/classroom/turn';

/**
 * Nobody else can open, close or fill the till of the school until the end of
 * the transaction: the count of a closing always holds every line of it. Whoever
 * also locks an invoice locks it first, so that nobody waits in a circle.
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
export function addTillLine(tx: Prisma.TransactionClient, line: TillLine) {
  return tx.cashMovement.create({ data: { id: createId(), ...line } });
}
