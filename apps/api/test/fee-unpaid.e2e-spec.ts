/** "Impayés": what is past due and left to pay, and how it becomes invoices. */
import { currentSchoolYear, isoDateIn, schoolYearFrom } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { InstallmentStatus, InvoiceStatus, type Student, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice, type UnpaidLine } from './support/fee-office';
import type { Account } from './support/school-harness';
import { SchoolHarness } from './support/school-harness';

const DAY_MS = 86_400_000;

describe('What is unpaid (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-unpaid');
  }, 60_000);

  // A school of its own for each case: a list is only right when it holds nothing else.
  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterAll(async () => {
    await harness.stop();
  });

  /** A class whose pupils owe 900 dinars in three months, the first of which is `late` days late. */
  async function owing(size: number, late = 40) {
    const { schoolClass, pupils } = await office.classOf(size);
    const fee = await office.fee();
    await office.assign(fee.id, {
      classId: schoolClass.id,
      installments: 3,
      firstDueDate: dayFromNow(-late),
    });
    return { schoolClass, pupils, fee };
  }

  const labels = (lines: UnpaidLine[]) => lines.map(({ label }) => label);

  describe('The list', () => {
    it('shows what is past due, and what is to come when asked', async () => {
      const { pupils, schoolClass, fee } = await owing(1);

      const late = await office.unpaid();

      expect(labels(late)).toEqual(['Tranche 1', 'Tranche 2']);
      expect(late[0]).toEqual({
        installmentId: expect.any(String),
        assignmentId: expect.any(String),
        studentId: pupils[0]!.id,
        studentName: `Adam ${pupils[0]!.lastName}`,
        studentLeft: false,
        classId: schoolClass.id,
        className: schoolClass.name,
        schoolYear: currentSchoolYear(),
        feeTypeId: fee.id,
        feeName: 'Scolarité',
        label: 'Tranche 1',
        dueDate: `${dayFromNow(-40)}T00:00:00.000Z`,
        amount: 300,
        installmentAmount: 300,
        overdue: true,
        invoiceId: null,
      });
      const upcoming = await office.unpaid('?when=upcoming');
      expect(labels(upcoming)).toEqual(['Tranche 3']);
      expect(upcoming[0]?.overdue).toBe(false);
    });

    it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
      'waits for the day after, by the calendar of the school (%s)',
      async (timezone) => {
        office = await FeeOffice.open(harness, { timezone });
        const { schoolClass } = await office.classOf(1);
        const give = async (name: string, firstDueDate: string) => {
          const fee = await office.fee({ name });
          await office.assign(fee.id, { classId: schoolClass.id, firstDueDate });
        };
        await give('Aujourd’hui', isoDateIn(timezone));
        await give('Hier', isoDateIn(timezone, new Date(Date.now() - DAY_MS)));

        expect((await office.unpaid()).map(({ feeName }) => feeName)).toEqual(['Hier']);
        expect((await office.unpaid('?when=upcoming')).map(({ feeName }) => feeName)).toEqual([
          'Aujourd’hui',
        ]);
      },
    );

    it('counts what is left on an invoice that is partly paid', async () => {
      await owing(1);
      const [first] = await office.unpaid();
      const { body } = await office.post(`installments/${first!.installmentId}/invoice`);
      await office.pay(body.invoiceId, 120.5);

      expect((await office.unpaid())[0]).toMatchObject({
        amount: 179.5,
        installmentAmount: 300,
        invoiceId: body.invoiceId,
      });
    });

    it('loses a line when it is paid, and finds it again when its invoice is cancelled', async () => {
      await owing(1);
      const [first, second] = await office.unpaid();
      const invoiceOf = async (line: UnpaidLine) =>
        (await office.post(`installments/${line.installmentId}/invoice`)).body.invoiceId;
      await office.pay(await invoiceOf(first!), 300);
      expect(labels(await office.unpaid())).toEqual(['Tranche 2']);

      await office.delete(`invoices/${await invoiceOf(second!)}`);

      expect(await office.unpaid()).toMatchObject([{ label: 'Tranche 2', invoiceId: null }]);
    });

    it('goes from the oldest day to the latest, and by name within a day', async () => {
      const { pupils } = await owing(6);
      const names = pupils.map(({ firstName, lastName }) => `${firstName} ${lastName}`);

      const late = await office.unpaid();

      expect(late.map(({ studentName }) => studentName)).toEqual([...names, ...names]);
      expect(labels(late.slice(0, 6))).toEqual(names.map(() => 'Tranche 1'));
    });

    it('settles in their order the instalments of an invoice moved to one day', async () => {
      const { schoolClass } = await office.classOf(1);
      const fee = await office.fee({ defaultAmount: 100, recurrence: 'MONTHLY' });
      await office.assign(fee.id, {
        classId: schoolClass.id,
        installments: 12,
        firstDueDate: dayFromNow(-20),
      });
      const every = [...(await office.unpaid()), ...(await office.unpaid('?when=upcoming'))];
      const { body } = await office.get('fee-assignments');
      await office.invoice(...every);
      const [{ invoiceId }] = (await office.unpaid()) as [UnpaidLine];
      // What a new due date does to the instalments that an invoice bills.
      await office.prisma.feeInstallment.updateMany({
        where: { tenantId: office.school.id, invoiceId },
        data: { dueDate: new Date(dayFromNow(-1)) },
      });

      await office.pay(invoiceId!, 250);

      const inOrder = Array.from({ length: 12 }, (_, index) => `Tranche ${index + 1}`);
      expect(labels(body.items[0].installments)).toEqual(inOrder);
      const [owed] = (await office.get('fee-assignments')).body.items;
      expect(labels(owed.installments)).toEqual(inOrder);
      expect(owed.installments.map(({ left }: { left: number }) => left)).toEqual([
        0, 0, 50, 100, 100, 100, 100, 100, 100, 100, 100, 100,
      ]);
      expect(labels(await office.unpaid())).toEqual(inOrder.slice(2));
    });

    it('can be read by class, pupil, fee and year', async () => {
      const { pupils, schoolClass, fee } = await owing(2);
      const other = await owing(1);
      const nextYear = schoolYearFrom(currentSchoolYear(), 1);
      const later = await office.classOf(1, { schoolYear: nextYear });
      const laterFee = await office.fee({ schoolYear: nextYear });
      await office.assign(laterFee.id, {
        classId: later.schoolClass.id,
        firstDueDate: dayFromNow(-1),
      });

      const people = async (query: string) =>
        [...new Set((await office.unpaid(query)).map(({ studentId }) => studentId))].sort();
      const ids = (students: Student[]) => students.map(({ id }) => id).sort();

      expect(await people('')).toHaveLength(4);
      expect(await people(`?classId=${schoolClass.id}`)).toEqual(ids(pupils));
      expect(await people(`?feeTypeId=${fee.id}`)).toEqual(ids(pupils));
      expect(await people(`?studentId=${other.pupils[0]!.id}`)).toEqual(ids(other.pupils));
      expect(await people(`?schoolYear=${nextYear}`)).toEqual(ids(later.pupils));
    });

    it('marks the pupils who left', async () => {
      const { pupils } = await owing(1);
      await office.prisma.student.update({
        where: { id: pupils[0]!.id },
        data: { deletedAt: new Date() },
      });

      expect(await office.unpaid()).toMatchObject([{ studentLeft: true }, { studentLeft: true }]);
    });

    it('is right about what was written before instalments followed their invoices', async () => {
      const { pupils } = await owing(1);
      const [first, second] = await office.unpaid();
      const invoice = (id: string, status: InvoiceStatus) =>
        office.prisma.invoice.create({
          data: {
            id: `${id}-${office.school.id}`,
            tenantId: office.school.id,
            studentId: pupils[0]!.id,
            title: 'Scolarité',
            amount: 300,
            status,
            dueDate: new Date(),
          },
        });
      const link = async (line: UnpaidLine, invoiceId: string) =>
        office.prisma.feeInstallment.update({
          where: { id: line.installmentId },
          data: { invoiceId, status: InstallmentStatus.PENDING },
        });
      await link(first!, (await invoice('paid', InvoiceStatus.PAID)).id);
      await link(second!, (await invoice('cancelled', InvoiceStatus.CANCELLED)).id);

      expect(await office.unpaid()).toMatchObject([{ label: 'Tranche 2', invoiceId: null }]);
      expect((await office.invoice(second!)).body).toMatchObject({ invoices: 1, skipped: 0 });
    });

    it('is closed to parents and teachers', async () => {
      for (const role of [UserRole.PARENT, UserRole.TEACHER, UserRole.STAFF]) {
        const person = await harness.account(office.school, role);
        await harness.as(person).get('/api/billing/unpaid').expect(403);
      }
    });
  });

  describe('Invoicing a selection', () => {
    const invoicesOf = (studentId: string) =>
      office.prisma.invoice.findMany({
        where: { studentId },
        include: { items: { orderBy: { label: 'asc' } } },
      });

    it('makes one invoice per pupil, with one line per instalment', async () => {
      const { pupils } = await owing(2);
      const lines = await office.unpaid();

      const { status, body } = await office.invoice(...lines);

      expect(status).toBe(200);
      expect(body).toEqual({ invoices: 2, installments: 4, amount: 1200, skipped: 0 });
      for (const { id } of pupils) {
        const [invoice, ...others] = await invoicesOf(id);
        expect(others).toEqual([]);
        expect(invoice).toMatchObject({
          title: 'Scolarité — Tranche 1 et Tranche 2',
          status: InvoiceStatus.PENDING,
        });
        expect(invoice?.items.map(({ label, amount }) => [label, amount.toNumber()])).toEqual([
          ['Scolarité — Tranche 1', 300],
          ['Scolarité — Tranche 2', 300],
        ]);
        expect(invoice?.amount.toNumber()).toBe(600);
      }
      expect((await office.unpaid()).every(({ invoiceId }) => invoiceId !== null)).toBe(true);
    });

    it('settles its instalments from the oldest when the family pays in part', async () => {
      await owing(1);
      await office.invoice(...(await office.unpaid()));
      const [first] = await office.unpaid();
      await office.pay(first!.invoiceId!, 450);

      expect(await office.unpaid()).toMatchObject([{ label: 'Tranche 2', amount: 150 }]);
    });

    it('is shown to the parents, who are told once', async () => {
      const { pupils } = await owing(1);
      const mother = await harness.account(office.school, UserRole.PARENT);
      await harness.linkParent(mother, pupils[0]!);

      await office.invoice(...(await office.unpaid()));

      const theirs = await harness.as(mother).get('/api/billing/my-invoices').expect(200);
      expect(theirs.body.items).toMatchObject([{ amount: 600 }]);
      const notices = await harness.accounts.eventually(
        () => office.prisma.notification.findMany({ where: { userId: mother.user.id } }),
        (found) => found.length > 0,
      );
      expect(notices).toHaveLength(1);
    });

    it('leaves alone what was invoiced meanwhile, whoever presses at the same instant', async () => {
      const { pupils } = await owing(3);
      const lines = await office.unpaid();
      const colleague = await harness.account(office.school, UserRole.SCHOOL_ADMIN);
      const press = (by: Account) =>
        harness
          .as(by)
          .post('/api/billing/unpaid/invoice')
          .send({ installmentIds: lines.map(({ installmentId }) => installmentId) })
          .then();

      const answers = await Promise.all([press(office.direction), press(colleague)]);

      expect(answers.map(({ body }) => body.invoices).sort()).toEqual([0, 3]);
      expect(answers.map(({ body }) => body.skipped).sort()).toEqual([0, 6]);
      for (const { id } of pupils) expect(await invoicesOf(id)).toHaveLength(1);
    });

    it('invoices the debt of a pupil who left, without writing to the family', async () => {
      const { pupils } = await owing(1);
      const mother = await harness.account(office.school, UserRole.PARENT);
      await harness.linkParent(mother, pupils[0]!);
      await office.prisma.student.update({
        where: { id: pupils[0]!.id },
        data: { deletedAt: new Date() },
      });
      const { pupils: present } = await owing(1);
      const father = await harness.account(office.school, UserRole.PARENT);
      await harness.linkParent(father, present[0]!);

      const { body } = await office.invoice(...(await office.unpaid()));

      expect(body.invoices).toBe(2);
      // Once the other family has been told, this one would have been too.
      await harness.accounts.eventually(
        () => office.prisma.notification.count({ where: { userId: father.user.id } }),
        (count) => count > 0,
      );
      expect(await office.prisma.notification.count({ where: { userId: mother.user.id } })).toBe(0);
    });

    it('takes a whole school at once', async () => {
      const { pupils, schoolClass } = await owing(1);
      const [{ id: _id, ...model }] = pupils as [Student];
      await office.prisma.student.createMany({
        data: Array.from({ length: 599 }, () => ({ ...model, id: createId(), photoUrl: null })),
      });
      const fee = await office.fee({ name: 'Rentrée' });
      await office.assign(fee.id, { classId: schoolClass.id, firstDueDate: dayFromNow(-1) });
      const lines = await office.unpaid(`?feeTypeId=${fee.id}`);

      const { status, body } = await office.invoice(...lines);

      expect(status).toBe(200);
      expect(body).toEqual({ invoices: 600, installments: 600, amount: 540_000, skipped: 0 });
    }, 40_000);

    it('does nothing with the instalments of another school', async () => {
      await owing(1);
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
      await owing(2);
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
});
