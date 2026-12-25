/** Taking back a fee that was invoiced: the invoices go with it, all at once or not at all. */
import { InvoiceStatus, NotificationType, type Student, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice, type UnpaidLine } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

describe('Taking a fee back with its invoices (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-taken-back');
  }, 60_000);

  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterAll(async () => {
    await harness.stop();
  });

  const takeBack = (id: string, { from = office, withInvoices = true } = {}) =>
    from.post(`fee-assignments/${id}/cancel`, { withInvoices });
  const invoices = () =>
    office.prisma.invoice.findMany({
      where: { tenantId: office.school.id },
      orderBy: { dueDate: 'asc' },
    });
  const statuses = async () => (await invoices()).map(({ status }) => status);

  /** A pupil who owes 900 dinars in three months, all of them invoiced: one invoice a month. */
  async function invoiced() {
    const { pupils, schoolClass } = await office.owing(1);
    await office.invoice(...(await office.owed()));
    const lines = await office.owed();
    return { pupil: pupils[0]!, schoolClass, id: lines[0]!.assignmentId, lines };
  }

  it('cancels them with the fee, and tells the parents', async () => {
    const { pupil, id } = await invoiced();
    const mother = await harness.account(office.school, UserRole.PARENT);
    await harness.linkParent(mother, pupil);

    expect((await takeBack(id)).status).toBe(204);

    expect(await statuses()).toEqual(Array(3).fill(InvoiceStatus.CANCELLED));
    expect(await office.owed()).toEqual([]);
    const told = await office.prisma.notification.findMany({ where: { userId: mother.user.id } });
    expect(told.map(({ type }) => type)).toEqual(Array(3).fill(NotificationType.INVOICE));
    expect(await harness.traces(office.school, 'invoice.cancelled')).toHaveLength(3);
    expect(await harness.traces(office.school, 'fee_assignment.cancelled')).toHaveLength(1);
  });

  it('is refused as long as the invoices were not spoken of', async () => {
    const { id } = await invoiced();

    const { status, body } = await takeBack(id, { withInvoices: false });

    expect(status).toBe(409);
    expect(body.code).toBe('FEE_ASSIGNMENT_INVOICED');
    expect(await statuses()).toEqual(Array(3).fill(InvoiceStatus.PENDING));
  });

  it('changes nothing at all once something was paid', async () => {
    const { id, lines } = await invoiced();
    await office.pay(lines[1]!.invoiceId!, 120);

    const { status, body } = await takeBack(id);

    expect(status).toBe(409);
    expect(body).toMatchObject({ code: 'FEE_ASSIGNMENT_PAID', paidAmount: 120 });
    expect((await statuses()).sort()).toEqual([
      InvoiceStatus.PARTIAL,
      InvoiceStatus.PENDING,
      InvoiceStatus.PENDING,
    ]);
    expect(await harness.traces(office.school, 'invoice.cancelled')).toEqual([]);
  });

  /** The bus, invoiced together with the rest: one invoice for all that is due on one day. */
  async function withTheBus(schoolClass: { id: string }, pupil: Student) {
    const bus = await office.fee({ name: 'Transport', defaultAmount: 60 });
    await office.assign(bus.id, {
      classId: schoolClass.id,
      studentIds: [pupil.id],
      firstDueDate: dayFromNow(-40),
    });
  }
  const busLine = (lines: UnpaidLine[]) => lines.find(({ feeName }) => feeName === 'Transport')!;

  it('leaves the other fees of the same invoice to pay, not invoiced any more', async () => {
    const { schoolClass, pupils } = await office.owing(1);
    await withTheBus(schoolClass, pupils[0]!);
    const late = await office.unpaid();
    await office.invoice(...late);
    const shared = busLine(await office.unpaid());
    const tuition = (await office.unpaid()).find(({ feeName }) => feeName !== 'Transport')!;
    expect(shared.invoiceId).not.toBeNull();

    await takeBack(tuition.assignmentId);

    expect(await office.owed()).toEqual([{ ...shared, invoiceId: null }]);
  });

  it('says why when the family paid another fee of the same invoice', async () => {
    const { schoolClass, pupils } = await office.owing(1);
    await withTheBus(schoolClass, pupils[0]!);
    await office.invoice(...(await office.unpaid()));
    const [{ invoiceId } = { invoiceId: null }] = await office.unpaid();
    await office.pay(invoiceId!, 10);
    const lines = await office.unpaid();

    const answers = await Promise.all(lines.map(({ assignmentId }) => takeBack(assignmentId)));

    expect(answers.map(({ status }) => status)).toEqual(lines.map(() => 409));
    for (const { body } of answers) {
      expect(['FEE_ASSIGNMENT_PAID', 'INVOICE_HAS_PAYMENTS']).toContain(body.code);
    }
    expect(await harness.traces(office.school, 'invoice.cancelled')).toEqual([]);
  });

  it('is done once, however many clicks', async () => {
    const { id } = await invoiced();

    const answers = await Promise.all([takeBack(id), takeBack(id), takeBack(id)]);

    expect(answers.map(({ status }) => status)).toEqual([204, 204, 204]);
    expect(await harness.traces(office.school, 'invoice.cancelled')).toHaveLength(3);
    expect(await harness.traces(office.school, 'fee_assignment.cancelled')).toHaveLength(1);
  });

  it('never crosses a payment that is being recorded', async () => {
    const { id, lines } = await invoiced();

    const [taken, paid] = await Promise.all([takeBack(id), office.pay(lines[2]!.invoiceId!, 300)]);

    // Whichever comes first: a family never pays an invoice that no longer stands.
    expect([
      [204, 409],
      [409, 201],
    ]).toContainEqual([taken.status, paid.status]);
    const cancelled = (await statuses()).filter((status) => status === InvoiceStatus.CANCELLED);
    expect(cancelled).toHaveLength(taken.status === 204 ? 3 : 0);
  });

  it('is closed to another school', async () => {
    const { id } = await invoiced();
    const neighbour = await FeeOffice.open(harness);

    expect((await takeBack(id, { from: neighbour })).status).toBe(404);
    expect(await statuses()).toEqual(Array(3).fill(InvoiceStatus.PENDING));
  });
});
