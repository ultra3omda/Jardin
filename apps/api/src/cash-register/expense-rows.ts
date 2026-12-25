import { NotFoundException } from '@nestjs/common';
import { CashSessionStatus, type Prisma } from '@prisma/client';

import { namesOf } from '../common/people/names-of';
import type { ExpenseDto } from './dto/expense.dto';

export const WITH_SUPPLIER = {
  supplier: { select: { tenantId: true, name: true, deletedAt: true } },
} satisfies Prisma.ExpenseInclude;

export type ExpenseRow = Prisma.ExpenseGetPayload<{ include: typeof WITH_SUPPLIER }>;

/** Who was paid. Before suppliers were checked, an expense could name that of another school. */
export const supplierIn = ({ supplier, tenantId }: ExpenseRow): ExpenseRow['supplier'] =>
  supplier?.tenantId === tenantId ? supplier : null;

/** Holds the expense until the end of the transaction, and reads it as it is now. */
export async function lockExpense(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<ExpenseRow> {
  await tx.$queryRaw`
    SELECT id FROM expenses WHERE id = ${id} AND "tenantId" = ${tenantId} FOR UPDATE`;
  const expense = await tx.expense.findFirst({
    where: { id, tenantId, deletedAt: null },
    include: WITH_SUPPLIER,
  });
  if (!expense) {
    throw new NotFoundException({
      code: 'EXPENSE_NOT_FOUND',
      message: 'Cette dépense est introuvable. Elle a peut-être été supprimée.',
    });
  }
  return expense;
}

export async function describeExpenses(
  db: Pick<Prisma.TransactionClient, 'user' | 'cashMovement'>,
  tenantId: string,
  expenses: readonly ExpenseRow[],
): Promise<ExpenseDto[]> {
  const [names, lines] = await Promise.all([
    namesOf(
      db,
      tenantId,
      expenses.map((expense) => expense.recordedById),
    ),
    db.cashMovement.findMany({
      where: { tenantId, expenseId: { in: expenses.map((expense) => expense.id) } },
      select: { expenseId: true, session: { select: { status: true } } },
    }),
  ]);
  const tills = new Map(lines.map(({ expenseId, session }) => [expenseId, session.status]));
  return expenses.map((expense) => {
    const { id, category, amount, paidAt, method, reference, notes, supplierId } = expense;
    const supplier = supplierIn(expense);
    return {
      id,
      category,
      amount: amount.toNumber(),
      paidAt,
      method,
      reference,
      notes,
      supplierId,
      supplierName: supplier?.name ?? null,
      isSupplierDeleted: !!supplier?.deletedAt,
      recordedByName: names.get(expense.recordedById) ?? null,
      isInTill: tills.has(id),
      isTillClosed: tills.get(id) === CashSessionStatus.CLOSED,
    };
  });
}
