/** What a school spends, and what the till keeps of it. */
import { isoDateIn } from '@ecole-saas/shared';
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { type Account, SchoolHarness } from './support/school-harness';
import { SpendingDesk } from './support/spending-desk';

describe('Expenses (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let sonia: Account;
  let ali: Account;
  let desk: SpendingDesk;

  beforeAll(async () => {
    harness = await SchoolHarness.start('expenses');
  });

  beforeEach(async () => {
    desk = await SpendingDesk.open(harness);
    ({ school, sonia, ali } = desk);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await harness?.stop();
  });

  async function openTill(openingFloat = 1000): Promise<string> {
    const { body } = await harness
      .as(sonia)
      .post('/api/cash-register/open')
      .send({ openingFloat })
      .expect(201);
    return body.id;
  }

  const closeTill = (id: string, countedAmount: number) =>
    harness
      .as(sonia)
      .post(`/api/cash-register/${id}/close`)
      .send({ countedAmount, notes: 'Comptage du soir' });
  const linesOf = (sessionId: string) =>
    harness.prisma.cashMovement.findMany({ where: { sessionId } });

  describe('recording', () => {
    it('takes cash out of the open till, and says who spent it and where', async () => {
      const till = await openTill();
      const supplierId = await desk.addSupplier();

      const { body } = await desk.spend({ supplierId, reference: ' F-12 ' }).expect(201);

      expect(body).toMatchObject({
        category: 'Fournitures',
        amount: 250.125,
        method: 'cash',
        reference: 'F-12',
        supplierId,
        supplierName: 'Papeterie Centrale',
        isSupplierDeleted: false,
        recordedByName: 'Sonia Trabelsi',
        isInTill: true,
        isTillClosed: false,
      });
      expect(body.paidAt.slice(0, 'YYYY-MM-DD'.length)).toBe(isoDateIn(school.timezone));
      expect(await linesOf(till)).toMatchObject([
        {
          kind: 'EXPENSE',
          label: 'Dépense : Fournitures (Papeterie Centrale)',
          expenseId: body.id,
          createdById: sonia.user.id,
        },
      ]);
      expect(await harness.traces(school, 'expense.created')).toMatchObject([
        {
          userId: sonia.user.id,
          metadata: { expenseId: body.id, amount: 250.125, method: 'cash', cashSessionId: till },
        },
      ]);
    });

    it('leaves the till alone for a cheque, and says so when no till is open', async () => {
      const { body: inCash } = await desk.spend().expect(201);
      const till = await openTill();
      const { body: byCheque } = await desk.spend({ method: 'cheque' }).expect(201);

      expect([inCash.isInTill, byCheque.isInTill]).toEqual([false, false]);
      expect(await linesOf(till)).toEqual([]);
    });

    it('writes the expense, its line and its trace together, or nothing', async () => {
      const till = await openTill();
      vi.spyOn(AuditTrailService.prototype, 'record').mockRejectedValue(new Error('no journal'));

      await desk.spend().expect(500);

      expect(await linesOf(till)).toEqual([]);
      expect(await harness.prisma.expense.count({ where: { tenantId: school.id } })).toBe(0);
    });

    it.each([
      ['a day that does not exist', { paidAt: '2026-02-30' }],
      ['a method that no school uses', { method: 'stripe' }],
      ['no money', { amount: 0 }],
      ['a tenth of a millime', { amount: 1.0001 }],
      ['no category', { category: '  ' }],
    ])('refuses %s', async (_case, wrong) => {
      await desk.spend(wrong).expect(400);
      expect(await harness.prisma.expense.count({ where: { tenantId: school.id } })).toBe(0);
    });
  });

  describe('changing', () => {
    it('keeps who did it, before and after, without the notes themselves', async () => {
      const supplierId = await desk.addSupplier();
      const { body: expense } = await desk.spend({ supplierId, paidAt: '2026-10-05' }).expect(201);

      const { body } = await desk
        .change(expense.id, {
          category: 'Entretien',
          paidAt: '2026-10-06',
          supplierId: '',
          notes: 'Vu avec la direction',
        })
        .expect(200);

      expect(body).toMatchObject({ category: 'Entretien', supplierId: null, amount: 250.125 });
      const [trace] = await harness.traces(school, 'expense.updated');
      expect(trace).toMatchObject({
        userId: ali.user.id,
        metadata: {
          expenseId: expense.id,
          category: 'Fournitures',
          amount: 250.125,
          values: {
            category: { from: 'Fournitures', to: 'Entretien' },
            paidAt: { from: '2026-10-05', to: '2026-10-06' },
            supplierId: { from: supplierId, to: null },
          },
        },
      });
      expect(trace!.metadata).toMatchObject({ fields: expect.arrayContaining(['notes']) });
      expect(JSON.stringify(trace)).not.toContain('Vu avec');
    });

    it('never touches the amount, and leaves no trace when nothing changes', async () => {
      const { body: expense } = await desk.spend().expect(201);
      await desk.change(expense.id, { amount: 1 }).expect(400);
      await desk.change(expense.id, { paidAt: null }).expect(400);
      await desk.change(expense.id, { category: 'Fournitures' }).expect(200);
      expect(await harness.traces(school, 'expense.updated')).toEqual([]);
    });
  });

  describe('deleting', () => {
    it('puts the money back in the open till, and names both people', async () => {
      const till = await openTill();
      const { body: expense } = await desk.spend().expect(201);
      const [line] = await linesOf(till);

      await desk.remove(expense.id).expect(204);

      expect(await linesOf(till)).toEqual([]);
      expect((await desk.list()).body).toMatchObject({ items: [], total: 0, totalAmount: 0 });
      expect(await harness.traces(school, 'expense.deleted')).toMatchObject([
        {
          userId: ali.user.id,
          metadata: {
            expenseId: expense.id,
            amount: 250.125,
            recordedById: sonia.user.id,
            cashMovement: { id: line!.id, cashSessionId: till, amount: 250.125 },
          },
        },
      ]);
      await desk.remove(expense.id).expect(404);
    });

    it('belongs to the direction: whoever keeps the till writes, and takes nothing back', async () => {
      const till = await openTill();
      const { body: expense } = await desk.spend({}, ali).expect(201);

      await desk.remove(expense.id, sonia).expect(403);

      expect(await linesOf(till)).toHaveLength(1);
      expect((await desk.list()).body.total).toBe(1);
    });

    it('leaves a closed till as it was counted: the money goes into the one that is open', async () => {
      const closed = await openTill();
      const { body: expense } = await desk.spend({ amount: 2500 }).expect(201);
      const { body: closure } = await closeTill(closed, 750).expect(201);
      expect((await desk.list()).body.items).toMatchObject([
        { id: expense.id, isInTill: true, isTillClosed: true },
      ]);

      const refused = await desk.remove(expense.id).expect(409);
      expect(refused.body.code).toBe('NO_OPEN_TILL');
      expect((await desk.list()).body.total).toBe(1);

      const today = await openTill(500);
      await desk.remove(expense.id).expect(204);

      expect((await desk.list()).body).toMatchObject({ total: 0, totalAmount: 0 });
      const { body: open } = await harness.as(sonia).get('/api/cash-register/current').expect(200);
      expect(open).toMatchObject({
        id: today,
        liveExpected: 3000,
        movements: [{ kind: 'INCOME', amount: 2500, label: 'Dépense supprimée : Fournitures' }],
      });
      expect(await linesOf(today)).toMatchObject([
        { expenseId: expense.id, createdById: ali.user.id },
      ]);
      const { body: kept } = await harness
        .as(ali)
        .get(`/api/cash-register/closures/${closed}`)
        .expect(200);
      expect(kept).toMatchObject({ ...closure, totalExpense: 2500 });
    });

    it('comes before the count of a closing, or waits for another till', async () => {
      const till = await openTill();
      const { body: expense } = await desk.spend({ amount: 400 }).expect(201);

      const [deleted, closed] = await Promise.all([desk.remove(expense.id), closeTill(till, 1000)]);

      expect(closed.status).toBe(201);
      expect([deleted.status, closed.body.expectedAmount]).toEqual(
        deleted.status === 204 ? [204, 1000] : [409, 600],
      );
    });

    it('keeps the line of the till when the trace cannot be written', async () => {
      const till = await openTill();
      const { body: expense } = await desk.spend().expect(201);
      vi.spyOn(AuditTrailService.prototype, 'record').mockRejectedValue(new Error('no journal'));

      await desk.remove(expense.id).expect(500);

      expect(await linesOf(till)).toHaveLength(1);
      expect((await desk.list()).body.total).toBe(1);
    });
  });

  describe('reading', () => {
    it('gives a page, and the total of all the pages', async () => {
      await desk.spend({ amount: 10.5, paidAt: '2026-09-30' }).expect(201);
      await desk.spend({ amount: 20.25, paidAt: '2026-10-01' }).expect(201);
      await desk.spend({ amount: 30, paidAt: '2026-10-31', category: 'Eau' }).expect(201);

      const { body: page } = await desk.list('?page=1&pageSize=1');
      const { body: october } = await desk.list('?from=2026-10-01&to=2026-10-31');
      const { body: water } = await desk.list('?category=Eau');

      expect(page).toMatchObject({ total: 3, totalAmount: 60.75, items: [{ category: 'Eau' }] });
      expect(october).toMatchObject({ total: 2, totalAmount: 50.25 });
      expect(water).toMatchObject({ total: 1, totalAmount: 30 });
    });

    it('stays in the school, and away from teachers and families', async () => {
      await desk.spend().expect(201);
      const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
      const teacher = await harness.account(school, UserRole.TEACHER);

      expect((await desk.list('', other)).body).toMatchObject({ items: [], total: 0 });
      await harness.as(teacher).get('/api/expenses').expect(403);
      await harness.as(teacher).get('/api/suppliers').expect(403);
    });
  });
});
