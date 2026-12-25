/** To whom a school pays: their name stays on what was paid, and in the school. */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';
import { SpendingDesk } from './support/spending-desk';

describe('Suppliers (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let sonia: Account;
  let ali: Account;
  let desk: SpendingDesk;

  beforeAll(async () => {
    harness = await SchoolHarness.start('suppliers');
  });

  beforeEach(async () => {
    desk = await SpendingDesk.open(harness);
    ({ school, sonia, ali } = desk);
  });

  afterAll(async () => {
    await harness?.stop();
  });

  it('keep their name on past expenses once deleted, and take no new one', async () => {
    const supplierId = await desk.addSupplier();
    const { body: expense } = await desk.spend({ supplierId }).expect(201);
    const { body: suppliers } = await harness.as(sonia).get('/api/suppliers').expect(200);
    expect(suppliers).toMatchObject([{ id: supplierId, expenseCount: 1 }]);

    await harness.as(ali).delete(`/api/suppliers/${supplierId}`).expect(204);

    const { items } = (await desk.list()).body;
    expect(items).toMatchObject([{ supplierName: 'Papeterie Centrale', isSupplierDeleted: true }]);
    await desk.spend({ supplierId }).expect(404);
    // The form of an old expense sends its supplier back as it was.
    await desk.change(expense.id, { supplierId, notes: 'Relu' }).expect(200);
    expect(await harness.traces(school, 'supplier.deleted')).toMatchObject([
      {
        userId: ali.user.id,
        metadata: { supplierId, name: 'Papeterie Centrale', expenseCount: 1 },
      },
    ]);
  });

  it('are changed and deleted by their own school only', async () => {
    const supplierId = await desk.addSupplier();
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

  it('of another school are refused, on a new expense and on one that changes', async () => {
    const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
    const supplierId = await desk.addSupplier('Chez le voisin', other);

    const { body } = await desk.spend({ supplierId }).expect(404);
    expect(body.code).toBe('SUPPLIER_NOT_FOUND');

    const { body: expense } = await desk.spend().expect(201);
    await desk.change(expense.id, { supplierId }).expect(404);
    const { items } = (await desk.list()).body;
    expect(items).toMatchObject([{ supplierId: null, supplierName: null }]);
  });

  it('of another school are not named by an expense written before the check, nor by the till', async () => {
    const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
    const supplierId = await desk.addSupplier('Chez le voisin', other);
    const till = (path: string, data: object) =>
      harness.as(sonia).post(`/api/cash-register/${path}`).send(data).expect(201);
    const { body: first } = await till('open', { openingFloat: 0 });
    const { body: expense } = await desk.spend({ amount: 10 }).expect(201);
    await harness.prisma.expense.update({ where: { id: expense.id }, data: { supplierId } });

    expect((await desk.list()).body.items).toMatchObject([{ supplierName: null }]);

    await till(`${first.id}/close`, { countedAmount: 0, notes: 'Avancés par Sonia' });
    await till('open', { openingFloat: 0 });
    await desk.remove(expense.id).expect(204);
    const lines = await harness.prisma.cashMovement.findMany({
      where: { expenseId: expense.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(lines.map(({ label }) => label)).toEqual([
      'Dépense : Fournitures',
      'Dépense supprimée : Fournitures',
    ]);
  });
});
