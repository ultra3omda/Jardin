import {
  type CashMovement,
  CashMovementKind,
  type CashRegisterSession,
  type Prisma,
} from '@prisma/client';

import { namesOf } from '../common/people/names-of';
import { computeExpected } from './cash-register.util';
import type { CashMovementDto, ClosureDto, OpenTillDto } from './dto/cash-session.dto';

type Db = Pick<Prisma.TransactionClient, 'cashMovement' | 'user'>;
type Names = ReadonlyMap<string, string>;

interface TillTotals {
  totalIncome: number;
  totalExpense: number;
}

/** What came in and went out of a till: added up by the database, over all its lines. */
export async function totalsOf(
  db: Pick<Db, 'cashMovement'>,
  { tenantId, id }: Pick<CashRegisterSession, 'tenantId' | 'id'>,
): Promise<TillTotals> {
  const sums = await db.cashMovement.groupBy({
    by: ['kind'],
    where: { tenantId, sessionId: id },
    _sum: { amount: true },
  });
  const totalOf = (kind: CashMovementKind): number =>
    sums.find((sum) => sum.kind === kind)?._sum.amount?.toNumber() ?? 0;
  return {
    totalIncome: totalOf(CashMovementKind.INCOME),
    totalExpense: totalOf(CashMovementKind.EXPENSE),
  };
}

export function expectedIn(
  { openingFloat }: Pick<CashRegisterSession, 'openingFloat'>,
  { totalIncome, totalExpense }: TillTotals,
): number {
  return computeExpected(openingFloat.toNumber(), [
    { kind: CashMovementKind.INCOME, amount: totalIncome },
    { kind: CashMovementKind.EXPENSE, amount: totalExpense },
  ]);
}

export function toMovementResponse(line: CashMovement, names: Names): CashMovementDto {
  const { id, kind, amount, label, createdAt, createdById, paymentId, expenseId } = line;
  const createdByName = names.get(createdById) ?? null;
  return {
    id,
    kind,
    amount: amount.toNumber(),
    label,
    createdAt,
    createdByName,
    paymentId,
    expenseId,
  };
}

/** The lines of a till, latest first, each with whoever wrote it. */
export async function movementsOf(
  db: Db,
  { tenantId, id }: Pick<CashRegisterSession, 'tenantId' | 'id'>,
): Promise<CashMovementDto[]> {
  const lines = await db.cashMovement.findMany({
    where: { tenantId, sessionId: id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  const names = await namesOf(
    db,
    tenantId,
    lines.map((line) => line.createdById),
  );
  return lines.map((line) => toMovementResponse(line, names));
}

export async function describeOpenTill(db: Db, till: CashRegisterSession): Promise<OpenTillDto> {
  const [totals, movements, names] = await Promise.all([
    totalsOf(db, till),
    movementsOf(db, till),
    namesOf(db, till.tenantId, [till.openedById]),
  ]);
  return {
    ...sharedPart(till, names),
    ...totals,
    liveExpected: expectedIn(till, totals),
    movements,
  };
}

export async function describeClosures(
  db: Pick<Db, 'user'>,
  tenantId: string,
  tills: readonly CashRegisterSession[],
): Promise<ClosureDto[]> {
  const people = tills.flatMap(({ openedById, closedById }) => [openedById, closedById]);
  const names = await namesOf(db, tenantId, people);
  return tills.map((till) => toClosureResponse(till, names));
}

export async function describeClosure(
  db: Pick<Db, 'user'>,
  till: CashRegisterSession,
): Promise<ClosureDto> {
  const { tenantId, openedById, closedById } = till;
  return toClosureResponse(till, await namesOf(db, tenantId, [openedById, closedById]));
}

function toClosureResponse(till: CashRegisterSession, names: Names): ClosureDto {
  return {
    ...sharedPart(till, names),
    closedAt: till.closedAt,
    closedByName: (till.closedById && names.get(till.closedById)) || null,
    expectedAmount: till.expectedAmount?.toNumber() ?? null,
    countedAmount: till.countedAmount?.toNumber() ?? null,
    variance: till.variance?.toNumber() ?? null,
  };
}

function sharedPart(till: CashRegisterSession, names: Names) {
  const { id, status, openedAt, openedById, openingFloat, notes } = till;
  return {
    id,
    status,
    openedAt,
    openedByName: names.get(openedById) ?? null,
    openingFloat: openingFloat.toNumber(),
    notes,
  };
}
