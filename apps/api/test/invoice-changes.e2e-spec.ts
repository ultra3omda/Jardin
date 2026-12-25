/**
 * What the direction may write on an invoice: creating it, moving its due date,
 * cancelling it. An amount is never corrected, the invoice is cancelled and made
 * again.
 */
import { type Class, type Invoice, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { addInstalment, addInvoice, FAR_AHEAD, LONG_AGO } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

const TYPED = {
  title: 'Cantine de janvier',
  dueDate: '2026-10-05',
  items: [{ label: 'Repas', quantity: 20, unitPrice: 4.55 }],
};

describe('Changes made to an invoice (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let mother: Account;
  let cp: Class;
  let lina: Student;

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-changes');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    mother = await harness.account(school, UserRole.PARENT, { locale: 'ar' });
    cp = await harness.addClass(school);
    lina = await harness.addPupil(school, cp, { firstName: 'Lina', lastName: 'Ben Ali' });
    await harness.linkParent(mother, lina);
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const create = (data: object = {}) =>
    harness
      .as(director)
      .post('/api/billing/invoices')
      .send({ ...TYPED, ...data });
  const cancel = ({ id }: Pick<Invoice, 'id'>, by = director) =>
    harness.as(by).delete(`/api/billing/invoices/${id}`);
  const change = ({ id }: Pick<Invoice, 'id'>, data: object) =>
    harness.as(director).patch(`/api/billing/invoices/${id}`).send(data);
  const stored = ({ id }: Pick<Invoice, 'id'>) =>
    harness.prisma.invoice.findUniqueOrThrow({ where: { id } });
  const noticesOf = ({ user }: Account) =>
    harness.prisma.notification.findMany({ where: { userId: user.id } });
  /** The instalments of Lina that "Impayés" calls late, hence that a reminder would speak of. */
  const lateInstalments = async (): Promise<string[]> => {
    const { body } = await harness
      .as(director)
      .get(`/api/billing/unpaid?studentId=${lina.id}`)
      .expect(200);
    return (body as { installmentId: string; overdue: boolean }[])
      .filter(({ overdue }) => overdue)
      .map(({ installmentId }) => installmentId);
  };

  describe('creating', () => {
    it('adds up its lines to the millime, and is written in the journal', async () => {
      const { body } = await create({ studentId: lina.id }).expect(201);

      expect(body).toMatchObject({ amount: 91, currency: 'TND', studentName: 'Lina Ben Ali' });
      expect(await harness.traces(school, 'invoice.created')).toMatchObject([
        {
          userId: director.user.id,
          resource: 'invoice',
          metadata: {
            invoiceId: body.id,
            invoiceNumber: body.number,
            studentId: lina.id,
            amount: 91,
            dueDate: '2026-10-05',
          },
        },
      ]);
    });

    it.each([
      ['another currency than the dinar', { currency: 'EUR' }],
      ['a tenth of a millime', { items: [{ label: 'Repas', quantity: 1, unitPrice: 4.5555 }] }],
      ['a line without a name', { items: [{ label: '  ', quantity: 1, unitPrice: 4 }] }],
      ['a title made of spaces', { title: '   ' }],
      ['a day that does not exist', { dueDate: '2026-02-30' }],
      ['more than the column can count', { items: [{ label: 'x', quantity: 1e10, unitPrice: 1 }] }],
    ])('refuses %s', async (_case, data) => {
      await create(data).expect(400);
      expect(await harness.prisma.invoice.count({ where: { tenantId: school.id } })).toBe(0);
    });

    it('needs a line, and a pupil of the school', async () => {
      const { body } = await create({ items: [] }).expect(400);
      expect(body.code).toBe('INVOICE_ITEMS_REQUIRED');

      const other = await harness.openSchool();
      const stranger = await harness.addPupil(other, await harness.addClass(other));
      const refused = await create({ studentId: stranger.id }).expect(404);
      expect(refused.body.code).toBe('STUDENT_NOT_FOUND');
    });

    it('tells the parents of a pupil, not those of one who left', async () => {
      const gone = await harness.addPupil(school, cp, { status: 'ALUMNI' });
      const father = await harness.account(school, UserRole.PARENT);
      await harness.linkParent(father, gone);

      await create({ studentId: gone.id }).expect(201);
      const { body: invoice } = await create({ studentId: lina.id }).expect(201);

      await harness.accounts.eventually(
        () => noticesOf(mother),
        (notices) => notices.length > 0,
      );
      expect(await noticesOf(mother)).toMatchObject([{ data: { invoiceId: invoice.id } }]);
      expect(await noticesOf(father)).toEqual([]);
    });
  });

  describe('editing', () => {
    it('moves the due date and the notes, and says what changed', async () => {
      const invoice = await addInvoice(harness, school, {
        studentId: lina.id,
        dueOn: '2026-10-05',
        notes: 'Avant',
      });

      const { body } = await change(invoice, { dueDate: '2099-01-15', notes: '' }).expect(200);

      expect(body).toMatchObject({ notes: null, isOverdue: false });
      expect(body.dueDate).toMatch(/^2099-01-15/);
      const [trace] = await harness.traces(school, 'invoice.updated');
      expect(trace).toMatchObject({
        userId: director.user.id,
        metadata: {
          invoiceId: invoice.id,
          studentId: lina.id,
          fields: ['dueDate', 'notes'],
          values: { dueDate: { from: '2026-10-05', to: '2099-01-15' } },
        },
      });
      expect(JSON.stringify(trace.metadata)).not.toContain('Avant');
    });

    it('gives as much time for the instalments it bills: the family is no longer called late', async () => {
      const invoice = await addInvoice(harness, school, { studentId: lina.id, dueOn: LONG_AGO });
      const late = await addInstalment(harness, invoice, 100, { dueOn: LONG_AGO });
      expect(await lateInstalments()).toEqual([late.installmentId]);

      await change(invoice, { dueDate: FAR_AHEAD }).expect(200);

      expect(await lateInstalments()).toEqual([]);
    });

    it('moves a settled instalment too: were its payment undone, the new date would count', async () => {
      const invoice = await addInvoice(harness, school, { studentId: lina.id, dueOn: LONG_AGO });
      await addInstalment(harness, invoice, 100, { dueOn: LONG_AGO });
      const payments = `/api/billing/invoices/${invoice.id}/payments`;
      const paid = await harness
        .as(director)
        .post(payments)
        .send({ amount: 100, method: 'card' })
        .expect(201);

      await change(invoice, { dueDate: FAR_AHEAD }).expect(200);
      await harness
        .as(director)
        .post(`${payments}/${paid.body.payments[0].id}/reversal`)
        .send({ reason: 'Saisi deux fois' })
        .expect(200);

      expect(await lateInstalments()).toEqual([]);
    });

    it('leaves the dates of its instalments alone when only the notes change', async () => {
      // One invoice for several instalments is due on the day of the last one.
      const invoice = await addInvoice(harness, school, { studentId: lina.id, dueOn: FAR_AHEAD });
      const late = await addInstalment(harness, invoice, 100, { dueOn: LONG_AGO });

      await change(invoice, { dueDate: FAR_AHEAD, notes: 'Vu avec la famille' }).expect(200);

      expect(await lateInstalments()).toEqual([late.installmentId]);
    });

    it('leaves no trace when nothing changes', async () => {
      const invoice = await addInvoice(harness, school, { dueOn: '2026-10-05' });
      await change(invoice, { dueDate: '2026-10-05' }).expect(200);
      expect(await harness.traces(school, 'invoice.')).toEqual([]);
    });

    it('never writes a state by hand, an amount, or a date that is not one', async () => {
      const invoice = await addInvoice(harness, school);
      await change(invoice, { status: 'PAID' }).expect(400);
      await change(invoice, { amount: 1 }).expect(400);
      await change(invoice, { dueDate: null }).expect(400);
      expect(await stored(invoice)).toMatchObject({ status: 'PENDING', dueDate: invoice.dueDate });
    });

    it('does not change an invoice that is cancelled', async () => {
      const invoice = await addInvoice(harness, school, { status: 'CANCELLED' });
      const { body } = await change(invoice, { notes: 'Trop tard' }).expect(409);
      expect(body.code).toBe('INVOICE_CANCELLED');
    });
  });

  describe('cancelling', () => {
    it('is refused while money is on the invoice', async () => {
      const invoice = await addInvoice(harness, school, { amount: 900, paid: [600] });

      const { body } = await cancel(invoice).expect(409);

      expect(body.code).toBe('INVOICE_HAS_PAYMENTS');
      expect((await stored(invoice)).status).toBe('PENDING');
      expect(await harness.traces(school, 'invoice.')).toEqual([]);
    });

    it('frees the instalment, tells the parents in their language, once', async () => {
      const invoice = await addInvoice(harness, school, {
        studentId: lina.id,
        amount: 300,
        number: '2026-000042',
      });
      const { installmentId } = await addInstalment(harness, invoice, 300);

      await cancel(invoice).expect(204);
      await cancel(invoice).expect(204);

      expect(await stored(invoice)).toMatchObject({ status: 'CANCELLED' });
      const { invoiceId } = await harness.prisma.feeInstallment.findUniqueOrThrow({
        where: { id: installmentId },
      });
      expect(invoiceId).toBeNull();
      expect(await noticesOf(mother)).toMatchObject([
        {
          type: 'INVOICE',
          title: 'فاتورة ملغاة',
          body: expect.stringContaining('2026-000042'),
          data: { invoiceId: invoice.id },
        },
      ]);
      expect(await harness.traces(school, 'invoice.cancelled')).toMatchObject([
        {
          userId: director.user.id,
          metadata: { invoiceId: invoice.id, amount: 300, statusBefore: 'PENDING' },
        },
      ]);
    });

    it('is not told to a parent whose account is closed, nor was the invoice', async () => {
      const father = await harness.account(school, UserRole.PARENT);
      await harness.linkParent(father, lina);
      await harness.prisma.user.update({
        where: { id: father.user.id },
        data: { deletedAt: new Date() },
      });

      const { body: invoice } = await create({ studentId: lina.id }).expect(201);
      await harness.accounts.eventually(
        () => noticesOf(mother),
        (notices) => notices.length > 0,
      );
      await cancel(invoice).expect(204);

      expect(await noticesOf(mother)).toHaveLength(2);
      expect(await noticesOf(father)).toEqual([]);
    });

    it('waits for the payment that is being recorded, and lets only one of the two through', async () => {
      const invoice = await addInvoice(harness, school);

      const [paid, cancelled] = await Promise.all([
        harness
          .as(director)
          .post(`/api/billing/invoices/${invoice.id}/payments`)
          .send({ amount: 100, method: 'card' }),
        cancel(invoice),
      ]);

      const { status } = await stored(invoice);
      expect([paid.status, cancelled.status, status]).toEqual(
        paid.status === 201 ? [201, 409, 'PAID'] : [409, 204, 'CANCELLED'],
      );
    });

    it('is out of reach for another school', async () => {
      const invoice = await addInvoice(harness, school);
      const other = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);
      await cancel(invoice, other).expect(404);
      expect((await stored(invoice)).status).toBe('PENDING');
    });
  });
});
