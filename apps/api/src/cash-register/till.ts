import { createId } from '@paralleldrive/cuid2';
import {
  type CashMovementKind,
  type CashRegisterSession,
  CashSessionStatus,
  type Prisma,
} from '@prisma/client';

import { waitForTurn } from '../attendance/classroom/turn';

/**
 * The till that is open, once nobody else can open, close or fill one until the
 * end of the transaction: the count of a closing always holds every line of it.
 * Whoever also locks an invoice locks it first, so that nobody waits in a circle.
 */
export async function takeOpenTill(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<CashRegisterSession | null> {
  await waitForTurn(tx, `till:${tenantId}`);
  return tx.cashRegisterSession.findFirst({
    where: { tenantId, status: CashSessionStatus.OPEN },
    orderBy: { openedAt: 'desc' },
  });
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
