/** Who owes which fee: read, corrected and taken back by the direction. */
import { currentSchoolYear } from '@ecole-saas/shared';
import { FeeAssignmentStatus, type Student } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

interface Instalment {
  id: string;
  label: string;
  dueDate: string;
  amount: number;
  left: number;
  invoiceId: string | null;
}

interface Assignment {
  id: string;
  studentId: string;
  studentName: string;
  feeName: string;
  status: FeeAssignmentStatus;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  untrackedAdvance: number;
  installments: Instalment[];
}

describe('Who owes which fee (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-assignments');
    office = await FeeOffice.open(harness);
  }, 60_000);

  afterAll(async () => {
    await harness.stop();
  });

  const listed = async (query: string): Promise<{ items: Assignment[]; total: number }> => {
    const { status, body } = await office.get(`fee-assignments${query}`);
    if (status !== 200) throw new Error(`List refused: ${JSON.stringify(body)}`);
    return body;
  };

  /** A pupil who owes 900 dinars in three months, the first of which is to come. */
  async function owing(terms: object = {}): Promise<{ pupil: Student; owed: Assignment }> {
    const { schoolClass, pupils } = await office.classOf(1);
    const fee = await office.fee();
    await office.assign(fee.id, { classId: schoolClass.id, installments: 3, ...terms });
    return { pupil: pupils[0]!, owed: (await listed(`?feeTypeId=${fee.id}`)).items[0]! };
  }

  const again = async ({ studentId }: Assignment) =>
    (await listed(`?studentId=${studentId}`)).items[0]!;
  const amounts = ({ installments }: Assignment) => installments.map(({ amount }) => amount);
  const invoiceOf = async ({ id }: Instalment): Promise<string> =>
    (await office.post(`installments/${id}/invoice`)).body.invoiceId;
  const lastTrace = async (action: string) =>
    (await harness.traces(office.school, action)).at(-1)?.metadata;

  describe('The list', () => {
    it('says what each pupil owes, has paid and still has to pay', async () => {
      const { pupil, owed } = await owing();
      await office.pay(await invoiceOf(owed.installments[0]!), 120.5);

      expect(await again(owed)).toEqual({
        id: owed.id,
        studentId: pupil.id,
        studentName: `Adam ${pupil.lastName}`,
        studentLeft: false,
        classId: pupil.classId,
        className: pupil.classroom,
        feeTypeId: expect.any(String),
        feeName: 'Scolarité',
        schoolYear: currentSchoolYear(),
        status: FeeAssignmentStatus.PARTIAL,
        totalAmount: 900,
        paidAmount: 120.5,
        balance: 779.5,
        untrackedAdvance: 0,
        installments: [
          {
            id: expect.any(String),
            label: 'Tranche 1',
            dueDate: expect.stringMatching(/^\d{4}-\d{2}-05$/),
            amount: 300,
            left: 179.5,
            invoiceId: expect.any(String),
          },
          expect.objectContaining({ label: 'Tranche 2', left: 300, invoiceId: null }),
          expect.objectContaining({ label: 'Tranche 3', left: 300, invoiceId: null }),
        ],
      });
    });

    it('is read by pages, in the order of the names, and searched by name', async () => {
      const { schoolClass } = await office.classOf(0);
      for (const lastName of ['Zouari', 'Élyes', 'ben Ali']) {
        await harness.addPupil(office.school, schoolClass, { firstName: 'Rim', lastName });
      }
      const fee = await office.fee();
      await office.assign(fee.id, { classId: schoolClass.id });
      const names = async (query: string) => {
        const { items, total } = await listed(`?classId=${schoolClass.id}${query}`);
        return { total, names: items.map(({ studentName }) => studentName) };
      };

      expect(await names('&page=1&pageSize=2')).toEqual({
        total: 3,
        names: ['Rim ben Ali', 'Rim Élyes'],
      });
      expect(await names('&page=2&pageSize=2')).toEqual({ total: 3, names: ['Rim Zouari'] });
      expect(await names('&search=ZOU rim')).toEqual({ total: 1, names: ['Rim Zouari'] });
      // As the pickers of pupils do: with or without the accents, and nothing for a mere sign.
      expect(await names('&search=elyes')).toEqual({ total: 1, names: ['Rim Élyes'] });
      expect(await names('&search=_')).toEqual({ total: 0, names: [] });
    });

    it('holds nothing of another school', async () => {
      const { owed } = await owing();
      const neighbour = await FeeOffice.open(harness);

      expect(
        (await neighbour.get(`fee-assignments?studentId=${owed.studentId}`)).body.items,
      ).toEqual([]);
    });
  });

  describe('Changing the amount', () => {
    const change = (id: string, totalAmount: unknown) =>
      office.patch(`fee-assignments/${id}`, { totalAmount });

    it('shares the new one between the instalments that are neither invoiced nor paid', async () => {
      const { owed } = await owing();
      await invoiceOf(owed.installments[0]!);

      const { status, body } = await change(owed.id, 810);

      expect(status).toBe(200);
      expect(body).toMatchObject({ id: owed.id, totalAmount: 810 });
      expect(amounts(await again(owed))).toEqual([300, 255, 255]);
    });

    it('stays exact to the millime', async () => {
      const { owed } = await owing();

      await change(owed.id, 100);

      expect(amounts(await again(owed))).toEqual([33.334, 33.333, 33.333]);
    });

    it('may come down to nothing: the fee is settled', async () => {
      const { owed } = await owing();

      await change(owed.id, 0);

      expect(await again(owed)).toMatchObject({
        status: FeeAssignmentStatus.PAID,
        totalAmount: 0,
        installments: [],
      });
    });

    it('adds an instalment when all of them are invoiced already', async () => {
      const { owed } = await owing({ installments: 1 });
      await invoiceOf(owed.installments[0]!);

      await change(owed.id, 1000);

      const { installments, balance } = await again(owed);
      expect(balance).toBe(1000);
      expect(installments).toMatchObject([
        { label: 'Tranche 1', amount: 900 },
        { label: 'Complément', amount: 100, invoiceId: null },
      ]);
    });

    it('never goes below what the family was invoiced', async () => {
      const { owed } = await owing();
      await invoiceOf(owed.installments[0]!);

      const { status, body } = await change(owed.id, 299.999);

      expect(status).toBe(409);
      expect(body).toMatchObject({ code: 'FEE_AMOUNT_BELOW_INVOICED', invoicedAmount: 300 });
      expect(amounts(await again(owed))).toEqual([300, 300, 300]);
    });

    it('repairs a fee given for nothing by an empty amount', async () => {
      const { owed } = await owing();
      await office.prisma.feeInstallment.updateMany({
        where: { assignmentId: owed.id },
        data: { amount: 0 },
      });
      await office.prisma.feeAssignment.update({
        where: { id: owed.id },
        data: { totalAmount: 0 },
      });

      await change(owed.id, 900);

      expect(await again(owed)).toMatchObject({ balance: 900, status: FeeAssignmentStatus.DUE });
      expect(amounts(await again(owed))).toEqual([300, 300, 300]);
    });

    it.each([
      ['brings back an advance that was taken off without being asked for', 900],
      ['leaves out one that was paid, when the total is typed without it', 550],
    ])('%s', async (_, total) => {
      const { owed } = await owing({ amount: 600 });
      await office.prisma.feeAssignment.update({
        where: { id: owed.id },
        data: { totalAmount: 900, advanceAmount: 300 },
      });
      expect(await again(owed)).toMatchObject({ untrackedAdvance: 300, balance: 600 });

      await change(owed.id, total);

      expect(await again(owed)).toMatchObject({ untrackedAdvance: 0, balance: total });
      expect(await lastTrace('fee_assignment.updated')).toMatchObject({
        values: { advanceAmount: { from: 300, to: 0 } },
      });
    });

    it.each([
      ['nothing', undefined],
      ['an emptied field', ''],
      ['a negative amount', -1],
    ])('refuses %s', async (_, amount) => {
      const { owed } = await owing();

      expect((await change(owed.id, amount)).status).toBe(400);
    });

    it('leaves the old and the new amount in the journal, once', async () => {
      const { owed } = await owing();
      const before = (await harness.traces(office.school, 'fee_assignment.updated')).length;

      await change(owed.id, 750);
      await change(owed.id, 750);

      const traces = await harness.traces(office.school, 'fee_assignment.updated');
      expect(traces).toHaveLength(before + 1);
      expect(traces.at(-1)?.userId).toBe(office.direction.user.id);
      expect(traces.at(-1)?.metadata).toMatchObject({
        assignmentId: owed.id,
        studentId: owed.studentId,
        feeName: owed.feeName,
        values: { totalAmount: { from: 900, to: 750 } },
      });
    });
  });

  describe('Taking it back', () => {
    const cancel = (id: string) => office.post(`fee-assignments/${id}/cancel`);

    it('leaves nothing to pay', async () => {
      const { owed } = await owing({ firstDueDate: dayFromNow(-10) });

      expect((await cancel(owed.id)).status).toBe(200);

      expect((await listed(`?studentId=${owed.studentId}`)).items).toEqual([]);
      expect((await listed(`?studentId=${owed.studentId}&cancelled=true`)).items).toMatchObject([
        { id: owed.id, status: FeeAssignmentStatus.CANCELLED, balance: 0, installments: [] },
      ]);
      expect(await office.unpaid(`?studentId=${owed.studentId}`)).toEqual([]);
      expect(await lastTrace('fee_assignment.cancelled')).toMatchObject({
        assignmentId: owed.id,
        studentId: owed.studentId,
        feeName: owed.feeName,
        totalAmount: 900,
      });
    });

    it('is refused, with the amount, once something was paid', async () => {
      const { owed } = await owing();
      await office.pay(await invoiceOf(owed.installments[0]!), 100);

      const { status, body } = await cancel(owed.id);

      expect(status).toBe(409);
      expect(body).toMatchObject({ code: 'FEE_ASSIGNMENT_PAID', paidAmount: 100 });
      expect(await again(owed)).toMatchObject({ totalAmount: 900 });
    });

    it('waits for its invoice to be cancelled', async () => {
      const { owed } = await owing();
      const invoiceId = await invoiceOf(owed.installments[0]!);

      const refusal = await cancel(owed.id);
      await office.delete(`invoices/${invoiceId}`);

      expect(refusal.status).toBe(409);
      expect(refusal.body).toMatchObject({
        code: 'FEE_ASSIGNMENT_INVOICED',
        invoiceIds: [invoiceId],
      });
      expect((await cancel(owed.id)).status).toBe(200);
    });

    it('is written once, however many clicks', async () => {
      const { owed } = await owing();
      const before = (await harness.traces(office.school, 'fee_assignment.cancelled')).length;

      const answers = await Promise.all([cancel(owed.id), cancel(owed.id), cancel(owed.id)]);

      expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(await harness.traces(office.school, 'fee_assignment.cancelled')).toHaveLength(
        before + 1,
      );
    });

    it('is not undone by giving the fee again to the class, unless asked', async () => {
      const { schoolClass, pupils } = await office.classOf(2);
      const fee = await office.fee();
      const terms = { classId: schoolClass.id, installments: 2 };
      await office.assign(fee.id, terms);
      const [first] = (await listed(`?feeTypeId=${fee.id}&studentId=${pupils[0]!.id}`)).items;
      await cancel(first!.id);

      const preview = await office.post('fee-assignments/preview', { feeTypeId: fee.id, ...terms });
      expect(preview.body).toMatchObject({
        students: [],
        alreadyAssigned: 1,
        cancelledBefore: [{ id: pupils[0]!.id }],
      });
      expect((await office.assign(fee.id, terms)).body).toMatchObject({
        created: 0,
        skipped: 1,
        cancelled: 1,
      });

      const { body } = await office.assign(fee.id, { ...terms, reassignCancelled: true });

      expect(body).toMatchObject({ created: 1, skipped: 1, cancelled: 0 });
      expect((await listed(`?feeTypeId=${fee.id}`)).items).toMatchObject([
        { balance: 900 },
        { balance: 900 },
      ]);
    });
  });

  it('is closed to another school', async () => {
    const { owed } = await owing();
    const neighbour = await FeeOffice.open(harness);

    const changed = await neighbour.patch(`fee-assignments/${owed.id}`, { totalAmount: 1 });
    const cancelled = await neighbour.post(`fee-assignments/${owed.id}/cancel`);

    expect([changed.status, cancelled.status]).toEqual([404, 404]);
    expect(changed.body.code).toBe('FEE_ASSIGNMENT_NOT_FOUND');
    expect(await again(owed)).toMatchObject({ totalAmount: 900, balance: 900 });
  });
});
