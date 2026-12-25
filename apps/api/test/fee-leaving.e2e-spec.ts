/** Deleting a pupil who still owes something: never without somebody having decided. */
import { InvoiceStatus, type Student } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice } from './support/fee-office';
import { heldOpen, untilTheyWait } from './support/held-open';
import { SchoolHarness } from './support/school-harness';

describe('Deleting a pupil who owes something (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-leaving');
  }, 60_000);

  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterAll(async () => {
    await harness.stop();
  });

  /** A pupil who owes 900 dinars in three months, the first of which was due `late` days ago. */
  async function owing(late: number): Promise<Student> {
    const { schoolClass, pupils } = await office.classOf(1);
    const fee = await office.fee();
    await office.assign(fee.id, {
      classId: schoolClass.id,
      installments: 3,
      firstDueDate: dayFromNow(-late),
    });
    return pupils[0]!;
  }

  const remove = ({ id }: Student, choice = '') =>
    harness.as(office.direction).delete(`/api/students/${id}${choice && `?openBalance=${choice}`}`);
  const owedBy = async ({ id }: Student) => ({
    late: await office.unpaid(`?studentId=${id}`),
    upcoming: await office.unpaid(`?studentId=${id}&when=upcoming`),
  });
  const isGone = async ({ id }: Student): Promise<boolean> =>
    (await office.prisma.student.findUniqueOrThrow({ where: { id } })).deletedAt !== null;
  const invoiceTyped = ({ id }: Student, status: InvoiceStatus) =>
    office.prisma.invoice.create({
      data: {
        id: createId(),
        tenantId: office.school.id,
        studentId: id,
        title: 'Sortie au zoo',
        amount: 45.5,
        dueDate: new Date(dayFromNow(30)),
        status,
      },
    });

  it('asks nothing for a pupil who owes nothing', async () => {
    const { pupils } = await office.classOf(1);
    await invoiceTyped(pupils[0]!, InvoiceStatus.PAID);
    await invoiceTyped(pupils[0]!, InvoiceStatus.CANCELLED);

    await remove(pupils[0]!).expect(204);

    expect(await isGone(pupils[0]!)).toBe(true);
  });

  it('is refused with what they owe, now and later', async () => {
    const pupil = await owing(40);

    const { body } = await remove(pupil).expect(409);

    expect(body).toMatchObject({ code: 'STUDENT_HAS_OPEN_BALANCE', due: 600, upcoming: 300 });
    // The apps that do not know this refusal show its text.
    expect(body.message).toMatch(/600,000\sTND/);
    expect(await isGone(pupil)).toBe(false);
  });

  it('counts the invoices typed by hand, for what is left on them', async () => {
    const { pupils } = await office.classOf(1);
    const { id } = await invoiceTyped(pupils[0]!, InvoiceStatus.PENDING);
    await office.pay(id, 20);

    const { body } = await remove(pupils[0]!).expect(409);

    expect(body).toMatchObject({ due: 25.5, upcoming: 0 });
  });

  it('takes back what is not due yet, when asked: nobody is asked for it any more', async () => {
    const pupil = await owing(-10);
    const { upcoming } = await owedBy(pupil);
    expect(upcoming).toHaveLength(3);

    await remove(pupil, 'cancel').expect(204);

    expect(await isGone(pupil)).toBe(true);
    expect(await owedBy(pupil)).toEqual({ late: [], upcoming: [] });
    const { body } = await office.post('unpaid/remind', {
      installmentIds: upcoming.map(({ installmentId }) => installmentId),
    });
    expect(body.sent).toBe(0);
  });

  it('never takes back what is late or invoiced: the debt stays, marked as of a pupil who left', async () => {
    const pupil = await owing(10);
    const [first] = (await owedBy(pupil)).late;
    const [second] = (await owedBy(pupil)).upcoming;
    await office.post(`installments/${second!.installmentId}/invoice`);

    await remove(pupil, 'cancel').expect(204);

    expect(await owedBy(pupil)).toMatchObject({
      late: [{ installmentId: first!.installmentId, studentLeft: true }],
      upcoming: [{ installmentId: second!.installmentId, studentLeft: true }],
    });
    const { items } = (await office.get(`fee-assignments?studentId=${pupil.id}`)).body;
    expect(items).toMatchObject([{ totalAmount: 600, balance: 600, studentLeft: true }]);
  });

  it('keeps the whole debt when asked', async () => {
    const pupil = await owing(40);

    await remove(pupil, 'keep').expect(204);

    const { late, upcoming } = await owedBy(pupil);
    expect(late).toHaveLength(2);
    expect(upcoming).toHaveLength(1);
    expect([...late, ...upcoming].every(({ studentLeft }) => studentLeft)).toBe(true);
  });

  describe('while the class is given a fee', () => {
    it('asks about what they were being given', async () => {
      const { schoolClass, pupils } = await office.classOf(2);
      const fee = await office.fee();
      const letThrough = await heldOpen(
        harness.accounts,
        (tx) => tx.$executeRaw`LOCK TABLE fee_installments IN SHARE MODE`,
      );
      const given = office.assign(fee.id, { classId: schoolClass.id });
      await untilTheyWait(harness.accounts, 1);

      const left = remove(pupils[0]!).then(({ status, body }) => ({ status, body }));
      await untilTheyWait(harness.accounts, 2);
      await letThrough();

      expect((await given).body).toMatchObject({ created: 2 });
      expect(await left).toMatchObject({ status: 409, body: { code: 'STUDENT_HAS_OPEN_BALANCE' } });
      expect(await isGone(pupils[0]!)).toBe(false);
    });

    it('leaves out whoever is already on their way out', async () => {
      const { schoolClass, pupils } = await office.classOf(2);
      const fee = await office.fee();
      const finish = await heldOpen(harness.accounts, (tx) =>
        tx.student.update({ where: { id: pupils[0]!.id }, data: { deletedAt: new Date() } }),
      );

      const given = office.assign(fee.id, { classId: schoolClass.id });
      await untilTheyWait(harness.accounts, 1);
      await finish();

      expect((await given).body).toMatchObject({ created: 1, total: 1 });
      expect(await office.owed()).toMatchObject([{ studentId: pupils[1]!.id }]);
    });
  });

  it('refuses a choice it does not know, rather than guess', async () => {
    const pupil = await owing(40);

    await remove(pupil, 'forget').expect(400);

    expect(await isGone(pupil)).toBe(false);
  });

  it('leaves the choice and the amounts in the journal', async () => {
    const pupil = await owing(40);
    await remove(pupil, 'cancel').expect(204);

    const traces = await harness.traces(office.school, 'student.deleted');

    expect(traces).toHaveLength(1);
    expect(traces[0]?.metadata).toMatchObject({
      studentId: pupil.id,
      openBalance: 'cancel',
      due: 600,
      upcoming: 300,
    });
  });
});
