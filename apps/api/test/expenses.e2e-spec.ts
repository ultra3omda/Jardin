/** What a school spends, to whom, and what the till keeps of it. */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { type Account, SchoolHarness } from './support/school-harness';

const TYPED = { category: 'Fournitures', amount: 250.125, paidAt: '2026-10-05', method: 'cash' };

describe('Expenses and suppliers (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let sonia: Account;
  let ali: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('expenses');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    const names = { firstName: 'Sonia', lastName: 'Trabelsi' };
    sonia = await harness.account(school, UserRole.STAFF, names);
    ali = await harness.account(school, UserRole.STAFF, { firstName: 'Ali', lastName: 'Mansour' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const spend = (data: object = {}, by = sonia) =>
    harness
      .as(by)
      .post('/api/expenses')
      .send({ ...TYPED, ...data });
  const change = (id: string, data: object) =>
    harness.as(ali).patch(`/api/expenses/${id}`).send(data);
  const remove = (id: string) => harness.as(ali).delete(`/api/expenses/${id}`);
  const list = (query = '', by = sonia) => harness.as(by).get(`/api/expenses${query}`).expect(200);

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

  async function addSupplier(name = 'Papeterie Centrale', by = sonia): Promise<string> {
    const { body } = await harness.as(by).post('/api/suppliers').send({ name }).expect(201);
    return body.id;
  }

  describe('recording', () => {
    it('takes cash out of the open till, and says who spent it and where', async () => {
      const till = await openTill();
      const supplierId = await addSupplier();

      const { body } = await spend({ supplierId, reference: ' F-12 ' }).expect(201);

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
      });
      expect(body.paidAt).toMatch(/^2026-10-05/);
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
      const { body: inCash } = await spend().expect(201);
      const till = await openTill();
      const { body: byCheque } = await spend({ method: 'cheque' }).expect(201);

      expect([inCash.isInTill, byCheque.isInTill]).toEqual([false, false]);
      expect(await linesOf(till)).toEqual([]);
    });

    it('writes the expense, its line and its trace together, or nothing', async () => {
      const till = await openTill();
      vi.spyOn(AuditTrailService.prototype, 'record').mockRejectedValue(new Error('no journal'));

      await spend().expect(500);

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
      await spend(wrong).expect(400);
      expect(await harness.prisma.expense.count({ where: { tenantId: school.id } })).toBe(0);
    });

    it('refuses the supplier of another school, when it is written and when it changes', async () => {
      const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
      const supplierId = await addSupplier('Chez le voisin', other);

      const { body } = await spend({ supplierId }).expect(404);
      expect(body.code).toBe('SUPPLIER_NOT_FOUND');

      const { body: expense } = await spend().expect(201);
      await change(expense.id, { supplierId }).expect(404);
      const { items } = (await list()).body;
      expect(items).toMatchObject([{ supplierId: null, supplierName: null }]);
    });

    it('does not read the name of the supplier of another school, written before the check', async () => {
      const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
      const supplierId = await addSupplier('Chez le voisin', other);
      const { body: expense } = await spend().expect(201);
      await harness.prisma.expense.update({ where: { id: expense.id }, data: { supplierId } });

      expect((await list()).body.items).toMatchObject([{ supplierName: null }]);
    });
  });

  describe('changing', () => {
    it('keeps who did it, before and after, without the notes themselves', async () => {
      const supplierId = await addSupplier();
      const { body: expense } = await spend({ supplierId }).expect(201);

      const { body } = await change(expense.id, {
        category: 'Entretien',
        paidAt: '2026-10-06',
        supplierId: '',
        notes: 'Vu avec la direction',
      }).expect(200);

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
      const { body: expense } = await spend().expect(201);
      await change(expense.id, { amount: 1 }).expect(400);
      await change(expense.id, { paidAt: null }).expect(400);
      await change(expense.id, { category: 'Fournitures' }).expect(200);
      expect(await harness.traces(school, 'expense.updated')).toEqual([]);
    });
  });

  describe('deleting', () => {
    it('puts the money back in the open till, and names both people', async () => {
      const till = await openTill();
      const { body: expense } = await spend().expect(201);
      const [line] = await linesOf(till);

      await remove(expense.id).expect(204);

      expect(await linesOf(till)).toEqual([]);
      expect((await list()).body).toMatchObject({ items: [], total: 0, totalAmount: 0 });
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
      await remove(expense.id).expect(404);
    });

    it('is refused once its till is closed', async () => {
      const till = await openTill();
      const { body: expense } = await spend().expect(201);
      await closeTill(till, 749.875).expect(201);

      const { body } = await remove(expense.id).expect(400);

      expect(body.code).toBe('EXPENSE_LOCKED_BY_CLOSURE');
      expect(await linesOf(till)).toHaveLength(1);
    });

    it('is either in the count of a closing or refused by it', async () => {
      const till = await openTill();
      const { body: expense } = await spend({ amount: 400 }).expect(201);

      const [deleted, closed] = await Promise.all([remove(expense.id), closeTill(till, 1000)]);

      expect(closed.status).toBe(201);
      expect([deleted.status, closed.body.expectedAmount]).toEqual(
        deleted.status === 204 ? [204, 1000] : [400, 600],
      );
    });

    it('keeps the line of the till when the trace cannot be written', async () => {
      const till = await openTill();
      const { body: expense } = await spend().expect(201);
      vi.spyOn(AuditTrailService.prototype, 'record').mockRejectedValue(new Error('no journal'));

      await remove(expense.id).expect(500);

      expect(await linesOf(till)).toHaveLength(1);
      expect((await list()).body.total).toBe(1);
    });
  });

  describe('reading', () => {
    it('gives a page, and the total of all the pages', async () => {
      await spend({ amount: 10.5, paidAt: '2026-09-30' }).expect(201);
      await spend({ amount: 20.25, paidAt: '2026-10-01' }).expect(201);
      await spend({ amount: 30, paidAt: '2026-10-31', category: 'Eau' }).expect(201);

      const { body: page } = await list('?page=1&pageSize=1');
      const { body: october } = await list('?from=2026-10-01&to=2026-10-31');
      const { body: water } = await list('?category=Eau');

      expect(page).toMatchObject({ total: 3, totalAmount: 60.75, items: [{ category: 'Eau' }] });
      expect(october).toMatchObject({ total: 2, totalAmount: 50.25 });
      expect(water).toMatchObject({ total: 1, totalAmount: 30 });
    });

    it('stays in the school, and away from teachers and families', async () => {
      await spend().expect(201);
      const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
      const teacher = await harness.account(school, UserRole.TEACHER);

      expect((await list('', other)).body).toMatchObject({ items: [], total: 0 });
      await harness.as(teacher).get('/api/expenses').expect(403);
      await harness.as(teacher).get('/api/suppliers').expect(403);
    });
  });

  describe('suppliers', () => {
    it('keep their name on past expenses once deleted, and take no new one', async () => {
      const supplierId = await addSupplier();
      const { body: expense } = await spend({ supplierId }).expect(201);
      const { body: suppliers } = await harness.as(sonia).get('/api/suppliers').expect(200);
      expect(suppliers).toMatchObject([{ id: supplierId, expenseCount: 1 }]);

      await harness.as(ali).delete(`/api/suppliers/${supplierId}`).expect(204);

      const { items } = (await list()).body;
      expect(items).toMatchObject([
        { supplierName: 'Papeterie Centrale', isSupplierDeleted: true },
      ]);
      await spend({ supplierId }).expect(404);
      // The form of an old expense sends its supplier back as it was.
      await change(expense.id, { supplierId, notes: 'Relu' }).expect(200);
      expect(await harness.traces(school, 'supplier.deleted')).toMatchObject([
        {
          userId: ali.user.id,
          metadata: { supplierId, name: 'Papeterie Centrale', expenseCount: 1 },
        },
      ]);
    });

    it('are changed and deleted by their own school only', async () => {
      const supplierId = await addSupplier();
      const other = await harness.account(await harness.openSchool(), UserRole.STAFF);

      await harness.as(other).patch(`/api/suppliers/${supplierId}`).send({ name: 'X' }).expect(404);
      await harness.as(other).delete(`/api/suppliers/${supplierId}`).expect(404);
      await harness.as(ali).patch(`/api/suppliers/${supplierId}`).send({ name: ' ' }).expect(400);
      const { body } = await harness
        .as(ali)
        .patch(`/api/suppliers/${supplierId}`)
        .send({ phone: '71 000 000', email: '' })
        .expect(200);

      expect(body).toMatchObject({ name: 'Papeterie Centrale', phone: '71 000 000', email: null });
    });
  });
});
