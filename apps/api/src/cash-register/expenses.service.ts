import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { CashMovementKind, type Prisma } from '@prisma/client';

import { fromDateColumn, toDateColumn } from '../attendance/classroom/calendar-day';
import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf } from '../student-health/shared/list-page';
import type {
  CreateExpenseDto,
  ExpenseDto,
  ExpensePageDto,
  ExpenseQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto';
import {
  describeExpenses,
  type ExpenseRow,
  lockExpense,
  supplierIn,
  WITH_SUPPLIER,
} from './expense-rows';
import { supplierOf } from './suppliers.service';
import { addTillLine, takeBackLine, takeTillFor } from './till';

/** What the school spends. Cash comes out of the open till, unless it was spent before it opened. */
@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(user: AuthenticatedUser, query: ExpenseQueryDto): Promise<ExpensePageDto> {
    const tenantId = schoolOf(user);
    const { page, pageSize, skip } = pageOf(query);
    const { category, supplierId, from, to } = query;
    const where: Prisma.ExpenseWhereInput = {
      tenantId,
      deletedAt: null,
      category,
      supplierId,
      paidAt: { gte: from && toDateColumn(from), lte: to && toDateColumn(to) },
    };
    const [expenses, { _count: total, _sum }] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        include: WITH_SUPPLIER,
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.expense.aggregate({ where, _count: true, _sum: { amount: true } }),
    ]);
    const items = await describeExpenses(this.prisma, tenantId, expenses);
    return { items, total, page, pageSize, totalAmount: _sum.amount?.toNumber() ?? 0 };
  }

  async create(
    user: AuthenticatedUser,
    dto: CreateExpenseDto,
    meta: RequestMeta,
  ): Promise<ExpenseDto> {
    const tenantId = schoolOf(user);
    const { amount, method, supplierId = null, reference, notes } = dto;
    const category = dto.category.trim();
    const paidAt = toDateColumn(dto.paidAt);
    const cashDay = {
      day: fromDateColumn(paidAt),
      timeZone: await timeZoneOf(this.prisma, tenantId),
    };

    const expense = await this.prisma.$transaction(async (tx) => {
      if (supplierId) await supplierOf(tx, tenantId, supplierId);
      const till = method === 'cash' ? await takeTillFor(tx, tenantId, cashDay) : null;
      const details = { category, amount, method, reference, notes, supplierId, paidAt };
      const created = await tx.expense.create({
        data: { id: createId(), tenantId, recordedById: user.id, ...details },
        include: WITH_SUPPLIER,
      });
      if (till) {
        await addTillLine(tx, {
          tenantId,
          sessionId: till.id,
          kind: CashMovementKind.EXPENSE,
          amount,
          label: `Dépense : ${namedInTill(created)}`,
          createdById: user.id,
          expenseId: created.id,
        });
      }
      await this.audit.record(
        {
          action: 'expense.created',
          resource: 'expense',
          metadata: { ...factsOf(created), cashSessionId: till?.id ?? null },
        },
        user,
        meta,
        tx,
      );
      return created;
    });
    return this.describe(expense);
  }

  /** Everything but the amount and the method, with which the till was counted. */
  async update(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateExpenseDto,
    meta: RequestMeta,
  ): Promise<ExpenseDto> {
    const tenantId = schoolOf(user);
    const expense = await this.prisma.$transaction(async (tx) => {
      const before = await lockExpense(tx, tenantId, id);
      const { supplierId, reference, notes } = dto;
      // A supplier deleted since stays on the expenses that name it.
      if (supplierId && supplierId !== before.supplierId) {
        await supplierOf(tx, tenantId, supplierId);
      }
      const category = dto.category?.trim();
      const paidAt = dto.paidAt === undefined ? undefined : toDateColumn(dto.paidAt);
      const changes = describeChanges(
        { ...before, paidAt: fromDateColumn(before.paidAt) },
        { category, paidAt: paidAt && fromDateColumn(paidAt), supplierId, reference, notes },
        { show: ['category', 'paidAt', 'supplierId', 'reference'], hide: ['notes'] },
      );
      if (changes.fields.length === 0) return before;
      const metadata = { ...nameOf(before), ...changes };
      const event = { action: 'expense.updated', resource: 'expense', metadata };
      await this.audit.record(event, user, meta, tx);
      return tx.expense.update({
        where: { id },
        data: { category, paidAt, supplierId, reference, notes },
        include: WITH_SUPPLIER,
      });
    });
    return this.describe(expense);
  }

  /** Its cash goes back into the till: its own, or the one that is open once that is closed. */
  async remove(user: AuthenticatedUser, id: string, meta: RequestMeta): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const expense = await lockExpense(tx, tenantId, id);
      const line = await takeBackLine(tx, {
        tenantId,
        origin: { expenseId: id },
        label: `Dépense supprimée : ${namedInTill(expense)}`,
        takenBackById: user.id,
      });
      await tx.expense.update({ where: { id }, data: { deletedAt: new Date() } });
      const cashMovement = line && {
        id: line.id,
        cashSessionId: line.sessionId,
        amount: line.amount.toNumber(),
      };
      const { recordedById } = expense;
      const metadata = { ...factsOf(expense), recordedById, cashMovement };
      const event = { action: 'expense.deleted', resource: 'expense', metadata };
      await this.audit.record(event, user, meta, tx);
    });
  }

  private async describe(expense: ExpenseRow): Promise<ExpenseDto> {
    const [described] = await describeExpenses(this.prisma, expense.tenantId, [expense]);
    return described!;
  }
}

/** How a line of the till names an expense. */
function namedInTill(expense: ExpenseRow): string {
  const supplier = supplierIn(expense);
  return supplier ? `${expense.category} (${supplier.name})` : expense.category;
}

/** What the journal keeps of an expense. */
function factsOf(expense: ExpenseRow): Prisma.InputJsonObject {
  const { method, supplierId, paidAt } = expense;
  return { ...nameOf(expense), method, supplierId, paidAt: fromDateColumn(paidAt) };
}

/** Which one it is, for whoever reads the journal. */
const nameOf = ({ id: expenseId, category, amount }: ExpenseRow) => ({
  expenseId,
  category,
  amount: amount.toNumber(),
});
