/**
 * Money received on invoices, on a real database: what is recorded, what is
 * refused, what reaches the till, and how a mistake is undone.
 */
import { isoDateIn } from '@ecole-saas/shared';
import { type Class, type Invoice, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { addInstalment, addInvoice } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

/** Never on the same day as each other, whatever the time it is. */
const FURTHEST_EAST = 'Pacific/Kiritimati';
const FURTHEST_WEST = 'Etc/GMT+12';
const DOUBLE_CLICK_MS = 10_000;

describe('Payments of an invoice (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let secretary: Account;
  let cp: Class;
  let lina: Student;
  let invoice: Invoice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-payments');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    secretary = await harness.account(school, UserRole.STAFF);
    cp = await harness.addClass(school);
    lina = await harness.addPupil(school, cp, { firstName: 'Lina', lastName: 'Ben Ali' });
    invoice = await addInvoice(harness, school, {
      amount: 900,
      studentId: lina.id,
      number: '2026-000042',
    });
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const pay = (data: object, { id } = invoice, by = director) =>
    harness.as(by).post(`/api/billing/invoices/${id}/payments`).send(data);
  const undo = (paymentId: string, reason = 'Erreur de saisie', by = director) =>
    harness
      .as(by)
      .post(`/api/billing/invoices/${invoice.id}/payments/${paymentId}/reversal`)
      .send({ reason });
  const stored = () =>
    harness.prisma.invoice.findUniqueOrThrow({
      where: { id: invoice.id },
      include: { payments: true },
    });
  const openTill = async (openingFloat = 100, by = secretary): Promise<string> =>
    (await harness.as(by).post('/api/cash-register/open').send({ openingFloat }).expect(201)).body
      .id;
  const movementsOf = (sessionId: string) =>
    harness.prisma.cashMovement.findMany({ where: { sessionId }, orderBy: { createdAt: 'asc' } });

  describe('recording', () => {
    it('settles the invoice when its two halves arrive at the same moment', async () => {
      const [cash, cheque] = await Promise.all([
        pay({ amount: 450, method: 'cash' }),
        pay({ amount: 450, method: 'cheque', reference: '0012' }),
      ]);

      expect([cash.status, cheque.status]).toEqual([201, 201]);
      expect(await stored()).toMatchObject({ status: 'PAID', paidAt: expect.any(Date) });
    });

    it('keeps one payment of a double click, and accepts the same amount later', async () => {
      const sessionId = await openTill();
      const answers = await Promise.all([
        pay({ amount: 100, method: 'cash' }),
        pay({ amount: 100, method: 'cash' }),
      ]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(answers.find(({ status }) => status === 409)?.body.code).toBe('DUPLICATE_PAYMENT');
      expect(await movementsOf(sessionId)).toHaveLength(1);

      const before = new Date(Date.now() - DOUBLE_CLICK_MS - 1);
      await harness.prisma.payment.updateMany({
        where: { invoiceId: invoice.id },
        data: { recordedAt: before },
      });
      await pay({ amount: 100, method: 'cash' }).expect(201);
    });

    it('refuses more than what is left, and says how much that is', async () => {
      await pay({ amount: 600.5, method: 'card' }).expect(201);

      const { body } = await pay({ amount: 299.501, method: 'cash' }).expect(400);
      expect(body).toMatchObject({ code: 'PAYMENT_EXCEEDS_BALANCE', balance: 299.5 });
      expect((await stored()).payments).toHaveLength(1);

      const settled = await pay({ amount: 299.5, method: 'cash' }).expect(201);
      expect(settled.body).toMatchObject({ status: 'PAID', paidAmount: 900, balance: 0 });
    });

    it('refuses money on an invoice that is settled or cancelled', async () => {
      const paid = await addInvoice(harness, school, { status: 'PAID' });
      const cancelled = await addInvoice(harness, school, { status: 'CANCELLED' });

      const onPaid = await pay({ amount: 1, method: 'cash' }, paid).expect(409);
      expect(onPaid.body.code).toBe('INVOICE_ALREADY_PAID');
      const onCancelled = await pay({ amount: 1, method: 'cash' }, cancelled).expect(409);
      expect(onCancelled.body.code).toBe('INVOICE_CANCELLED');
    });

    it.each([
      ['nothing', { amount: 0, method: 'cash' }],
      ['a tenth of a millime', { amount: 10.1234, method: 'cash' }],
      ['a means that is not connected', { amount: 10, method: 'stripe' }],
      ['a day that does not exist', { amount: 10, method: 'cash', paidOn: '2026-02-30' }],
    ])('refuses %s', async (_case, data) => {
      await pay(data).expect(400);
      expect((await stored()).payments).toEqual([]);
    });

    it('asks for the number of a cheque', async () => {
      const { body } = await pay({ amount: 10, method: 'cheque', reference: ' ' }).expect(400);
      expect(body.code).toBe('CHEQUE_REFERENCE_REQUIRED');
    });

    it('takes the day it was paid, never one that the school has not reached', async () => {
      const { body } = await pay({ amount: 900, method: 'card', paidOn: '2026-10-05' }).expect(201);
      expect(isoDateIn(school.timezone, new Date(body.payments[0].paidAt))).toBe('2026-10-05');
      expect(isoDateIn(school.timezone, new Date(body.paidAt))).toBe('2026-10-05');

      const paidOn = isoDateIn(FURTHEST_EAST);
      const answerFrom = async (timezone: string) => {
        const place = await harness.openSchool({ timezone });
        const by = await harness.account(place, UserRole.SCHOOL_ADMIN);
        const bill = await addInvoice(harness, place);
        return pay({ amount: 1, method: 'card', paidOn }, bill, by);
      };
      expect((await answerFrom(FURTHEST_EAST)).status).toBe(201);
      const early = await answerFrom(FURTHEST_WEST);
      expect([early.status, early.body.code]).toEqual([400, 'PAYMENT_DATE_IN_FUTURE']);
    });

    it('says which payment it is, even when one of a later day was there already', async () => {
      await pay({ amount: 100, method: 'card' }).expect(201);
      const { body } = await pay({ amount: 200, method: 'card', paidOn: '2026-10-05' }).expect(201);
      expect(body.payments[0]).toMatchObject({ amount: 200, id: body.recordedPaymentId });
    });

    it('puts cash in the till under the name of who took it, with the pupil and the invoice', async () => {
      const sessionId = await openTill();

      const { body } = await pay({ amount: 300, method: 'cash' }).expect(201);

      expect(await movementsOf(sessionId)).toMatchObject([
        {
          kind: 'INCOME',
          createdById: director.user.id,
          paymentId: body.payments[0].id,
          label: expect.stringMatching(/2026-000042.*Lina Ben Ali/),
        },
      ]);
      expect(body.payments).toMatchObject([
        { amount: 300, method: 'cash', isInTill: true, recordedByName: 'Prénom Nom' },
      ]);
      const [trace] = await harness.traces(school, 'payment.recorded');
      expect(trace).toMatchObject({
        userId: director.user.id,
        resource: 'payment',
        metadata: { invoiceId: invoice.id, amount: 300, method: 'cash', cashSessionId: sessionId },
      });
    });

    it('says that cash is in no till when none is open', async () => {
      const { body } = await pay({ amount: 300, method: 'cash' }).expect(201);
      expect(body.payments).toMatchObject([{ isInTill: false }]);
    });

    it('keeps its note for the direction: a family reads the payment without it', async () => {
      const mother = await harness.account(school, UserRole.PARENT);
      await harness.linkParent(mother, lina);
      const notes = 'Le reste est promis pour lundi';

      const { body } = await pay({ amount: 300, method: 'cash', notes }).expect(201);
      const theirs = await harness.as(mother).get('/api/billing/my-invoices').expect(200);

      expect(body.payments).toMatchObject([{ amount: 300, notes }]);
      expect(theirs.body.items[0].payments).toMatchObject([{ amount: 300 }]);
      expect(theirs.text).not.toContain(notes);
    });

    it('is out of reach for another school, and for whoever does not run this one', async () => {
      const other = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);
      await pay({ amount: 1, method: 'cash' }, invoice, other).expect(404);
      await pay({ amount: 1, method: 'cash' }, invoice, secretary).expect(403);
      expect((await stored()).payments).toEqual([]);
    });
  });

  describe('undoing', () => {
    const recorded = async (data: object): Promise<string> =>
      (await pay(data).expect(201)).body.recordedPaymentId;

    it('takes the cash out of a till that is still open, and reopens the invoice', async () => {
      const sessionId = await openTill();
      const paymentId = await recorded({ amount: 900, method: 'cash' });

      const { body } = await undo(paymentId, 'Saisi sur la mauvaise facture').expect(200);

      expect(body).toMatchObject({
        status: 'PENDING',
        paidAmount: 0,
        balance: 900,
        paidAt: null,
        payments: [],
      });
      expect(await movementsOf(sessionId)).toEqual([]);
      const [trace] = await harness.traces(school, 'payment.reversed');
      expect(trace).toMatchObject({
        userId: director.user.id,
        metadata: {
          paymentId,
          amount: 900,
          method: 'cash',
          reason: 'Saisi sur la mauvaise facture',
          recordedById: director.user.id,
        },
      });
    });

    it('leaves a closed till as it was counted: the money leaves the one that is open', async () => {
      const closed = await openTill();
      const paymentId = await recorded({ amount: 300, method: 'cash' });
      const closing = harness.as(secretary).post(`/api/cash-register/${closed}/close`);
      await closing.send({ countedAmount: 400 }).expect(201);

      const refused = await undo(paymentId).expect(409);
      expect(refused.body.code).toBe('NO_OPEN_TILL');
      expect((await stored()).payments).toHaveLength(1);

      const today = await openTill(500);
      await undo(paymentId).expect(200);
      expect(await movementsOf(closed)).toHaveLength(1);
      expect(await movementsOf(today)).toMatchObject([
        { kind: 'EXPENSE', createdById: director.user.id, label: expect.stringContaining('Lina') },
      ]);
      expect((await movementsOf(today))[0]?.amount.toNumber()).toBe(300);
    });

    it('asks again for the instalment that the payment had settled', async () => {
      const { assignmentId } = await addInstalment(harness, invoice, 900);
      const fee = () =>
        harness.prisma.feeAssignment.findUniqueOrThrow({
          where: { id: assignmentId },
          select: { status: true, installments: { select: { status: true } } },
        });
      const paymentId = await recorded({ amount: 900, method: 'card' });
      expect(await fee()).toEqual({ status: 'PAID', installments: [{ status: 'PAID' }] });

      await undo(paymentId).expect(200);

      expect(await fee()).toEqual({ status: 'DUE', installments: [{ status: 'PENDING' }] });
    });

    it('takes the money off an invoice cancelled in the past, which stays cancelled', async () => {
      const paymentId = await recorded({ amount: 900, method: 'card' });
      const past = { status: 'CANCELLED', paidAt: null } as const;
      await harness.prisma.invoice.update({ where: { id: invoice.id }, data: past });

      const { body } = await undo(paymentId).expect(200);

      expect(body).toMatchObject({ ...past, paidAmount: 0, balance: 0, payments: [] });
      expect(await stored()).toMatchObject({ ...past, payments: [] });
    });

    it('happens once, whatever the number of clicks', async () => {
      const paymentId = await recorded({ amount: 300, method: 'card' });

      const answers = await Promise.all([undo(paymentId), undo(paymentId)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([200, 404]);
      expect(await harness.traces(school, 'payment.reversed')).toHaveLength(1);
    });

    it('needs a reason, and belongs to the direction of the school', async () => {
      const paymentId = await recorded({ amount: 300, method: 'card' });
      const other = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);

      await undo(paymentId, '  ').expect(400);
      await undo(paymentId, 'Erreur', secretary).expect(403);
      await undo(paymentId, 'Erreur', other).expect(404);
      expect((await stored()).payments).toHaveLength(1);
    });
  });
});
