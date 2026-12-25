/** A fee that shares its invoices: what the direction is told of it, and what the parents hear. */
import { NotificationType, type Student, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice, type UnpaidLine } from './support/fee-office';
import { type Account, SchoolHarness } from './support/school-harness';

/** As it is read: without the marks that say which way a word goes. */
const asRead = (text: string): string => text.replace(/[\u200f\u2068\u2069]/g, '');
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
        `Les factures ${a}, ${b} et ${c} d'${name} sont annulées : elles ne sont plus à payer. Le reste vous sera facturé de nouveau.`,
      ),
      notice(
        'Invoices cancelled',
        `Invoices ${a}, ${b} and ${c} for ${name} are cancelled: they no longer have to be paid. You will be invoiced again for the rest.`,
      ),
      notice(
        'Facturas anuladas',
        `Las facturas ${a}, ${b} y ${c} de ${name} están anuladas: ya no hay que pagarlas. El resto se te facturará de nuevo.`,
      ),
      notice(
        'فواتير ملغاة',
        `أُلغيت الفواتير ${a} و${b} و${c} الخاصة بـ ${name}: لم يعد عليك دفعها. ستصلك فاتورة جديدة بالمبلغ الباقي.`,
      ),
    ]);
  });

  it('speaks to them of one invoice as it always did, and of the rest only when there is one', async () => {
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
    expect(second!.body).toMatch(/Le reste vous sera facturé de nouveau\.$/);
  });
});
