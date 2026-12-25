/** "Facturer": how what is owed becomes invoices, and how the families hear of them. */
import { createId } from '@paralleldrive/cuid2';
import { InvoiceStatus, type Notification, type Student, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice } from './support/fee-office';
import { type Account, SchoolHarness } from './support/school-harness';

/** As many as the list holds, hence as many as can be ticked at once. */
const WHOLE_SCHOOL = 1000;

describe('Invoicing a selection (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-invoicing');
  }, 60_000);

  // A school of its own for each case: a list is only right when it holds nothing else.
  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterAll(async () => {
    await harness.stop();
  });

  const invoicesOf = (studentId: string) =>
    office.prisma.invoice.findMany({
      where: { studentId },
      include: { items: { orderBy: { label: 'asc' } } },
      orderBy: { number: 'asc' },
    });

  const parentOf = async (pupil: Student): Promise<Account> => {
    const parent = await harness.account(office.school, UserRole.PARENT);
    await harness.linkParent(parent, pupil);
    return parent;
  };
  const toldTo = ({ user }: Account): Promise<Notification[]> =>
    office.prisma.notification.findMany({ where: { userId: user.id } });
  /** The notices leave after the answer, one family after the other. */
  const onceTold = (parent: Account): Promise<Notification[]> =>
    harness.accounts.eventually(
      () => toldTo(parent),
      (found) => found.length > 0,
    );
  const ids = (rows: { id: string }[]) => rows.map(({ id }) => id).sort();

  it('makes one invoice per pupil and per due day, numbered in the order of the days', async () => {
    const { pupils } = await office.owing(2);
    const lines = await office.owed();

    const { status, body } = await office.invoice(...lines);

    expect(status).toBe(200);
    expect(body).toEqual({ invoices: 6, installments: 6, amount: 1800, skipped: 0 });
    for (const { id } of pupils) {
      const invoices = await invoicesOf(id);
      expect(
        invoices.map(({ title, dueDate, items }) => [title, dueDate.toISOString(), items.length]),
      ).toEqual(
        lines
          .filter(({ studentId }) => studentId === id)
          .map(({ label, dueDate }) => [`Scolarité — ${label}`, dueDate, 1]),
      );
      expect(invoices.map(({ amount }) => amount.toNumber())).toEqual([300, 300, 300]);
    }
    expect((await office.owed()).every(({ invoiceId }) => invoiceId !== null)).toBe(true);
  });

  it('says that the same invoices are late in every place that shows them', async () => {
    const { pupils } = await office.owing(1);
    const mother = await parentOf(pupils[0]!);

    await office.invoice(...(await office.owed()));

    const late = (await office.unpaid()).map(({ invoiceId }) => invoiceId).sort();
    expect(late).toHaveLength(2);
    expect(ids((await office.get('invoices?status=OVERDUE')).body.items)).toEqual(late);
    expect((await office.get('stats')).body).toMatchObject({ totalOverdue: 600, overdueCount: 2 });
    const { body } = await harness.as(mother).get('/api/billing/my-invoices').expect(200);
    const theirs = body.items.filter(({ isOverdue }: { isOverdue: boolean }) => isOverdue);
    expect(ids(theirs)).toEqual(late);
  });

  it('puts on one invoice what a pupil owes for the same day, one line per fee', async () => {
    const { schoolClass, pupils } = await office.classOf(1);
    for (const [name, defaultAmount] of [
      ['Scolarité', 900],
      ['Cantine', 60],
    ] as const) {
      const fee = await office.fee({ name, defaultAmount });
      await office.assign(fee.id, { classId: schoolClass.id, firstDueDate: dayFromNow(-5) });
    }

    const { body } = await office.invoice(...(await office.unpaid()));

    expect(body).toEqual({ invoices: 1, installments: 2, amount: 960, skipped: 0 });
    const [invoice] = await invoicesOf(pupils[0]!.id);
    expect(invoice).toMatchObject({ status: InvoiceStatus.PENDING, feeTypeId: null });
    expect(invoice?.items.map(({ label, amount }) => [label, amount.toNumber()])).toEqual([
      ['Cantine — Tranche 1', 60],
      ['Scolarité — Tranche 1', 900],
    ]);
    expect(invoice?.amount.toNumber()).toBe(960);

    await office.pay(invoice!.id, 500);
    const left = (await office.unpaid()).reduce((sum, { amount }) => sum + amount, 0);
    expect(left).toBe(460);
  });

  it('is told to the parents in one message, however many invoices', async () => {
    const { pupils } = await office.owing(2);
    const [mother, father] = [await parentOf(pupils[0]!), await parentOf(pupils[1]!)];

    await office.invoice(...(await office.owed()));

    // Two families, three invoices each: whoever is told last ends the round.
    await onceTold(mother);
    await onceTold(father);
    const { body: theirs } = await harness.as(mother).get('/api/billing/my-invoices').expect(200);
    expect(theirs.items).toHaveLength(3);
    const notices = await toldTo(mother);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ type: 'INVOICE', title: 'Nouvelles factures' });
    expect(notices[0]!.body).toMatch(/^3 factures .* 900,000\sTND/);
    // It leads to their list: no invoice in particular.
    expect(notices[0]!.data).not.toHaveProperty('invoiceId');
  });

  it('is told of one invoice by its amount, and leads to it', async () => {
    const { pupils } = await office.owing(1);
    const mother = await parentOf(pupils[0]!);
    const [first] = await office.unpaid();

    await office.invoice(first!);

    const [invoice] = await invoicesOf(pupils[0]!.id);
    const [notice] = await onceTold(mother);
    expect(notice).toMatchObject({ title: 'Nouvelle facture', data: { invoiceId: invoice!.id } });
    expect(notice!.body).toMatch(/300,000\sTND/);
  });

  it('leaves alone what was invoiced meanwhile, whoever presses at the same instant', async () => {
    const { pupils } = await office.owing(3);
    const lines = await office.unpaid();
    const colleague = await harness.account(office.school, UserRole.SCHOOL_ADMIN);
    const press = (by: Account) =>
      harness
        .as(by)
        .post('/api/billing/unpaid/invoice')
        .send({ installmentIds: lines.map(({ installmentId }) => installmentId) })
        .then();

    const answers = await Promise.all([press(office.direction), press(colleague)]);

    expect(answers.map(({ body }) => body.invoices).sort()).toEqual([0, 6]);
    expect(answers.map(({ body }) => body.skipped).sort()).toEqual([0, 6]);
    for (const { id } of pupils) expect(await invoicesOf(id)).toHaveLength(2);
  });

  it('invoices the debt of a pupil who left, without writing to the family', async () => {
    const { pupils } = await office.owing(1);
    const mother = await parentOf(pupils[0]!);
    await office.prisma.student.update({
      where: { id: pupils[0]!.id },
      data: { deletedAt: new Date() },
    });
    const { pupils: present } = await office.owing(1);
    const father = await parentOf(present[0]!);

    const { body } = await office.invoice(...(await office.unpaid()));

    expect(body.invoices).toBe(4);
    // Once the other family has been told, this one would have been too.
    await onceTold(father);
    expect(await toldTo(mother)).toEqual([]);
  });

  it('takes a whole school at once', async () => {
    const { pupils, schoolClass } = await office.classOf(1);
    const [{ id: _id, ...model }] = pupils as [Student];
    await office.prisma.student.createMany({
      data: Array.from({ length: WHOLE_SCHOOL - 1 }, () => ({
        ...model,
        id: createId(),
        photoUrl: null,
      })),
    });
    const fee = await office.fee({ name: 'Rentrée' });
    await office.assign(fee.id, { classId: schoolClass.id, firstDueDate: dayFromNow(-1) });

    const { status, body } = await office.invoice(...(await office.unpaid()));

    expect(status).toBe(200);
    expect(body).toEqual({
      invoices: WHOLE_SCHOOL,
      installments: WHOLE_SCHOOL,
      amount: 900 * WHOLE_SCHOOL,
      skipped: 0,
    });
  }, 60_000);

  it('does nothing with the instalments of another school', async () => {
    await office.owing(1);
    const lines = await office.unpaid();
    const neighbour = await FeeOffice.open(harness);

    const { body } = await neighbour.invoice(...lines);

    expect(body).toEqual({ invoices: 0, installments: 0, amount: 0, skipped: 2 });
    expect(
      (await neighbour.post(`installments/${lines[0]!.installmentId}/invoice`)).body.code,
    ).toBe('INSTALLMENT_NOT_FOUND');
    expect((await office.unpaid()).every(({ invoiceId }) => invoiceId === null)).toBe(true);
  });

  it('leaves one entry in the journal', async () => {
    await office.owing(2);
    const lines = await office.unpaid();
    await office.invoice(...lines);

    const traces = await harness.traces(office.school, 'fee.invoiced');

    expect(traces).toHaveLength(1);
    expect(traces[0]?.userId).toBe(office.direction.user.id);
    expect(traces[0]?.metadata).toMatchObject({
      amount: 1200,
      installmentIds: expect.arrayContaining(lines.map(({ installmentId }) => installmentId)),
    });
  });
});
