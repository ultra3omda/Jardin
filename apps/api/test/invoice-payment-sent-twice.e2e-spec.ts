/**
 * The same payment sent twice: somebody pressed twice, or a browser that lost the answer sent
 * it again by itself. One is kept, and the refusal of the other says which one, so that the
 * screen shows it as received.
 */
import { type Invoice, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

const DOUBLE_CLICK_MS = 10_000;
const NUMBER = '2026-000042';
const CASH = { amount: 100.5, method: 'cash' };

describe('A payment sent twice (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let invoice: Invoice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-payment-sent-twice');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    invoice = await addInvoice(harness, school, { amount: 900, number: NUMBER });
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const pay = (data: object, by = director) =>
    harness.as(by).post(`/api/billing/invoices/${invoice.id}/payments`).send(data);
  const kept = () => harness.prisma.payment.findMany({ where: { invoiceId: invoice.id } });

  it('is kept once, and the refusal says which one is kept', async () => {
    const till = await harness
      .as(director)
      .post('/api/cash-register/open')
      .send({ openingFloat: 0 });

    const answers = await Promise.all([pay(CASH), pay(CASH)]);

    const recorded = answers.find(({ status }) => status === 201);
    const refused = answers.find(({ status }) => status === 409);
    expect(refused?.body).toMatchObject({
      code: 'DUPLICATE_PAYMENT',
      payment: {
        id: recorded?.body.recordedPaymentId,
        amount: CASH.amount,
        invoiceNumber: NUMBER,
      },
    });
    expect(await kept()).toMatchObject([{ id: recorded?.body.recordedPaymentId }]);
    const lines = { where: { sessionId: till.body.id } };
    expect(await harness.prisma.cashMovement.count(lines)).toBe(1);
    expect(await harness.traces(school, 'payment.recorded')).toHaveLength(1);
  });

  it('is said to be recorded, not that the invoice is settled by it', async () => {
    const { body } = await pay({ amount: 900, method: 'card' }).expect(201);

    const again = await pay({ amount: 900, method: 'card' }).expect(409);

    expect(again.body).toMatchObject({
      code: 'DUPLICATE_PAYMENT',
      payment: { id: body.recordedPaymentId, amount: 900 },
    });
  });

  it('is another payment by another means, of another amount, or ten seconds later', async () => {
    await pay(CASH).expect(201);
    await pay({ ...CASH, method: 'card' }).expect(201);
    await pay({ ...CASH, amount: 100.501 }).expect(201);
    await harness.prisma.payment.updateMany({
      where: { invoiceId: invoice.id },
      data: { recordedAt: new Date(Date.now() - DOUBLE_CLICK_MS - 1) },
    });
    await pay(CASH).expect(201);

    expect(await kept()).toHaveLength(4);
  });

  it('is not named to another school', async () => {
    const other = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);
    await pay(CASH).expect(201);

    const { body } = await pay(CASH, other).expect(404);

    expect(body.code).toBe('INVOICE_NOT_FOUND');
    expect(body).not.toHaveProperty('payment');
  });
});
