/** A fee that shares its invoices: what the direction is told of it, and what the parents hear. */
import { InvoiceStatus, NotificationType, type Student, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice, type UnpaidLine } from './support/fee-office';
import { type Account, SchoolHarness } from './support/school-harness';

/** As it is read: without the marks that say which way a word goes. */
const asRead = (text: string): string => text.replace(/[\u200f\u2068\u2069]/g, '');
/** Said to the parents after what is cancelled, when a fee of their child stays. */
const STILL_DUE = {
  fr: 'Les frais encore dus vous seront facturés de nouveau.',
  en: 'You will be invoiced again for the fees still due.',
  es: 'Las cuotas que sigan pendientes se te facturarán de nuevo.',
  ar: 'ستصلك فاتورة جديدة بالرسوم التي لا تزال مستحقّة.',
};
const sumOf = (lines: readonly UnpaidLine[]): number =>
  lines.reduce((sum, { amount }) => sum + amount, 0);

describe('A fee that shares its invoices (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-sharing-invoices');
  }, 60_000);

  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterAll(async () => {
    await harness.stop();
  });

  const takeBack = (id: string) =>
    office.post(`fee-assignments/${id}/cancel`, { withInvoices: true });

  /** A pupil who owes the canteen on the same three days as the tuition: one invoice a day. */
  async function sharing() {
    const { pupils, schoolClass } = await office.owing(1);
    const { id } = await office.fee({ name: 'Cantine', defaultAmount: 300 });
    const firstDueDate = dayFromNow(-40);
    await office.assign(id, { classId: schoolClass.id, installments: 3, firstDueDate });
    await office.invoice(...(await office.owed()));
    const lines = await office.owed();
    const idOf = (fee: string) => lines.find(({ feeName }) => feeName === fee)!.assignmentId;
    return {
      schoolClass,
      pupil: pupils[0]!,
      canteen: idOf('Cantine'),
      tuition: idOf('Scolarité'),
    };
  }

  async function parentOf(pupil: Student, locale: 'fr' | 'en' | 'es' | 'ar'): Promise<Account> {
    const parent = await harness.account(office.school, UserRole.PARENT, { locale });
    await harness.linkParent(parent, pupil);
    return parent;
  }
  /** All they were told, but for the invoices they received. */
  const heardBy = async ({ user }: Account) =>
    (await office.prisma.notification.findMany({ where: { userId: user.id } }))
      .filter(({ title }) => title !== 'Nouvelle facture')
      .map(({ title, body, type, data }) => ({ title, body: asRead(body), type, data }));
  /** The numbers of the school, the first due first. */
  const numbers = async () =>
    (
      await office.prisma.invoice.findMany({
        where: { tenantId: office.school.id },
        orderBy: { dueDate: 'asc' },
      })
    ).map(({ id, number }) => ({ id, number: number! }));

  it('says what taking it back leaves to invoice, which is in the list of what is unpaid', async () => {
    const { canteen } = await sharing();

    const { status, body } = await takeBack(canteen);

    expect(status).toBe(200);
    const late = await office.unpaid();
    expect(body).toEqual({ invoices: 3, leftToInvoice: 900, lateToInvoice: sumOf(late) });
    expect(late).toHaveLength(2);
    expect(
      (await office.owed()).map(({ feeName, amount, invoiceId }) => [feeName, amount, invoiceId]),
    ).toEqual(Array(3).fill(['Scolarité', 300, null]));
  });

  describe('before the question', () => {
    const read = (id: string, from = office) => from.get(`fee-assignments/${id}/invoices`);
    const cancel = (...ids: string[]) =>
      Promise.all(ids.map((id) => office.delete(`invoices/${id}`)));

    it('says what its invoices are, what else they hold, and whether somebody will be told', async () => {
      const { pupil, canteen } = await sharing();

      const { status, body } = await read(canteen);

      expect(status).toBe(200);
      const invoices = (await numbers()).map((invoice) => ({
        ...invoice,
        title: expect.any(String),
        canBeCancelled: true,
      }));
      expect(body).toEqual({
        invoices,
        otherFees: [{ feeName: 'Scolarité', amount: 900 }],
        paidAmount: 0,
        lowestAmount: 0,
        parentsTold: false,
      });
      await parentOf(pupil, 'fr');
      expect((await read(canteen)).body.parentsTold).toBe(true);
    });

    it('has nothing to say of a fee that is on no invoice', async () => {
      await office.owing(1);
      const [{ assignmentId }] = (await office.owed()) as [UnpaidLine];

      expect((await read(assignmentId)).body).toMatchObject({
        invoices: [],
        otherFees: [],
        paidAmount: 0,
        lowestAmount: 0,
      });
    });

    it('says how far the amount can go down once something was paid, and it can', async () => {
      const { canteen } = await sharing();
      const [paid, ...unpaid] = await numbers();
      await office.pay(paid!.id, 400);

      const { body } = await read(canteen);

      expect(body).toMatchObject({
        invoices: [
          { ...paid, canBeCancelled: false },
          ...unpaid.map((invoice) => ({ ...invoice, canBeCancelled: true })),
        ],
        // Of the two that can go: what was paid with the first one is not due any more.
        otherFees: [{ feeName: 'Scolarité', amount: 600 }],
        paidAmount: 100,
        lowestAmount: 100,
      });
      const lower = (totalAmount: number) =>
        office.patch(`fee-assignments/${canteen}`, { totalAmount });
      const refused = await lower(100);
      expect(refused.status).toBe(409);
      expect(refused.body).toMatchObject({
        code: 'FEE_AMOUNT_BELOW_INVOICED',
        invoicedAmount: 300,
        lowestAmount: 100,
        invoices: body.invoices,
      });

      await cancel(...unpaid.map(({ id }) => id));

      expect((await lower(99.999)).body).toMatchObject({ invoicedAmount: 100, lowestAmount: 100 });
      expect((await lower(100)).body).toMatchObject({ totalAmount: 100, balance: 0 });
    });

    it.each([
      // The tuition is the older of the two: it is paid first.
      ['a payment that went to another fee', 50, 0],
      ['a payment of a part of it', 350, 50],
    ])('keeps an invoice that holds %s', async (_, amount, paidAmount) => {
      const { canteen } = await sharing();
      const [first] = await numbers();
      await office.pay(first!.id, amount);

      expect((await read(canteen)).body).toMatchObject({
        invoices: [{ canBeCancelled: false }, { canBeCancelled: true }, { canBeCancelled: true }],
        paidAmount,
        lowestAmount: 100,
      });
    });

    it('keeps an invoice that was marked paid without a payment', async () => {
      const { canteen } = await sharing();
      const [first] = await numbers();
      await office.prisma.invoice.update({
        where: { id: first!.id },
        data: { status: InvoiceStatus.PAID },
      });

      expect((await read(canteen)).body).toMatchObject({
        invoices: [{ canBeCancelled: false }, { canBeCancelled: true }, { canBeCancelled: true }],
        paidAmount: 100,
        lowestAmount: 100,
      });
    });

    it('is for the direction of the school, and for a fee that stands', async () => {
      const { pupil, canteen } = await sharing();
      const mother = await parentOf(pupil, 'fr');
      const teacher = await harness.account(office.school, UserRole.TEACHER);
      const path = `/api/billing/fee-assignments/${canteen}/invoices`;

      for (const somebody of [mother, teacher]) await harness.as(somebody).get(path).expect(403);
      const elsewhere = await read(canteen, await FeeOffice.open(harness));
      await takeBack(canteen);
      const gone = await read(canteen);

      expect([elsewhere, gone].map(({ status, body }) => [status, body.code])).toEqual(
        Array(2).fill([404, 'FEE_ASSIGNMENT_NOT_FOUND']),
      );
    });
  });

  it('leaves nothing to invoice when it was alone on its invoices, or on none', async () => {
    const { schoolClass } = await office.owing(1);
    const { id } = await office.fee({ name: 'Uniforme', defaultAmount: 80 });
    await office.assign(id, { classId: schoolClass.id, firstDueDate: dayFromNow(9) });
    const [alone, , , uninvoiced] = await office.owed();
    await office.invoice(alone!);

    const answers = [await takeBack(alone!.assignmentId), await takeBack(uninvoiced!.assignmentId)];

    expect(answers.map(({ body }) => body)).toEqual([
      { invoices: 1, leftToInvoice: 0, lateToInvoice: 0 },
      { invoices: 0, leftToInvoice: 0, lateToInvoice: 0 },
    ]);
  });

  it('tells each parent once, however many invoices, in the language they read', async () => {
    const { pupil, canteen } = await sharing();
    const parents = [
      await parentOf(pupil, 'fr'),
      await parentOf(pupil, 'en'),
      await parentOf(pupil, 'es'),
      await parentOf(pupil, 'ar'),
    ];

    await takeBack(canteen);

    const invoices = await numbers();
    const [a, b, c] = invoices.map(({ number }) => number);
    const name = `${pupil.firstName} ${pupil.lastName}`;
    const notice = (title: string, body: string) => [
      {
        title,
        body,
        type: NotificationType.INVOICE,
        data: { invoiceIds: invoices.map(({ id }) => id), studentName: name, amount: 1200 },
      },
    ];
    expect(await Promise.all(parents.map(heardBy))).toEqual([
      notice(
        'Factures annulées',
        `Les factures ${a}, ${b} et ${c} d'${name} sont annulées : elles ne sont plus à payer. ${STILL_DUE.fr}`,
      ),
      notice(
        'Invoices cancelled',
        `Invoices ${a}, ${b} and ${c} for ${name} are cancelled: they no longer have to be paid. ${STILL_DUE.en}`,
      ),
      notice(
        'Facturas anuladas',
        `Las facturas ${a}, ${b} y ${c} de ${name} están anuladas: ya no hay que pagarlas. ${STILL_DUE.es}`,
      ),
      notice(
        'فواتير ملغاة',
        `أُلغيت الفواتير ${a} و${b} و${c} الخاصة بـ ${name}: لم يعد عليك دفعها. ${STILL_DUE.ar}`,
      ),
    ]);
  });

  it('speaks to them of one invoice as it always did, and of what is due only when something is', async () => {
    const { pupil, schoolClass, tuition } = await sharing();
    const father = await parentOf(pupil, 'fr');
    const bus = await office.fee({ name: 'Transport', defaultAmount: 60 });
    await office.assign(bus.id, { classId: schoolClass.id, firstDueDate: dayFromNow(12) });
    const alone = (await office.owed()).find(({ feeName }) => feeName === 'Transport')!;
    await office.invoice(alone);

    await takeBack(alone.assignmentId);
    const [first] = await heardBy(father);
    await takeBack(tuition);
    const second = (await heardBy(father)).find(({ title }) => title === 'Factures annulées');

    expect(first).toMatchObject({ title: 'Facture annulée', data: { amount: 60 } });
    expect(first!.body).toMatch(/^La facture \S+ d.+ \(60,000\sTND\) est annulée : .+ à payer\.$/);
    expect(second!.body.endsWith(STILL_DUE.fr)).toBe(true);
  });

  describe('One of its invoices, cancelled by itself', () => {
    it('tells the parents that what it asked for is still due: no fee went with it', async () => {
      const { pupil } = await sharing();
      const father = await parentOf(pupil, 'fr');
      const [{ id, number }] = (await numbers()) as [{ id: string; number: string }];

      expect((await office.delete(`invoices/${id}`)).status).toBe(204);

      const [notice, ...others] = await heardBy(father);
      expect(others).toEqual([]);
      expect(notice!.body.replace(/\s/g, ' ')).toBe(
        `La facture ${number} d'${pupil.firstName} ${pupil.lastName} (400,000 TND) est annulée : elle n'est plus à payer. ${STILL_DUE.fr}`,
      );
    });
  });
});
