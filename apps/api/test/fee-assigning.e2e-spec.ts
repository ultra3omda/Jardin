/** Giving a fee to pupils: to the right ones, for the right amount, once. */
import { currentSchoolYear, isoDateIn, schoolYearFrom } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { FeeAssignmentStatus, Sex, StudentStatus, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { firstDueDateAfter } from '../src/billing/fees/fee-schedule';
import { dayFromNow, FeeOffice } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

const NEXT_YEAR = schoolYearFrom(currentSchoolYear(), 1);

describe('Giving a fee to pupils (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-assigning');
    office = await FeeOffice.open(harness);
  }, 60_000);

  afterAll(async () => {
    await harness.stop();
  });

  /** Who owes this fee, with their instalments in the order of the days. */
  const debtsOf = (feeTypeId: string) =>
    office.prisma.feeAssignment.findMany({
      where: { feeTypeId },
      include: { installments: { orderBy: { dueDate: 'asc' } }, student: true },
      orderBy: { student: { lastName: 'asc' } },
    });

  describe('The pupils', () => {
    it('of a level are those of its classes, and nobody else', async () => {
      const cp = await office.classOf(2, { name: 'CP-A', level: 'CP' });
      const other = await office.classOf(1, { name: 'CP-B', level: 'cp' });
      await office.classOf(3, { name: 'CE1-A', level: 'CE1' });
      await harness.addPupil(office.school, null, { lastName: 'Sans classe' });
      const fee = await office.fee({ name: 'Frais CP' });

      const { status, body } = await office.assign(fee.id, { level: 'CP', installments: 3 });

      expect(status).toBe(201);
      expect(body).toEqual({
        created: 3,
        skipped: 0,
        cancelled: 0,
        total: 3,
        amountPerStudent: 900,
      });
      const billed = (await debtsOf(fee.id)).map(({ studentId }) => studentId).sort();
      expect(billed).toEqual([...cp.pupils, ...other.pupils].map(({ id }) => id).sort());
    });

    it('of a level are never those of another one that looks like it', async () => {
      const one = await office.classOf(1, { level: 'CP_1' });
      const same = await office.classOf(1, { level: 'cp_1 ' });
      await office.classOf(1, { level: 'CPA1' });
      const fee = await office.fee();

      await office.assign(fee.id, { level: 'CP_1' });

      const billed = (await debtsOf(fee.id)).map(({ studentId }) => studentId).sort();
      expect(billed).toEqual([one.pupils[0]!.id, same.pupils[0]!.id].sort());
      expect((await office.assign(fee.id, { level: '%' })).body.code).toBe('FEE_NO_STUDENT');
    });

    it('are not billed when no class has that level', async () => {
      const fee = await office.fee();

      const { status, body } = await office.assign(fee.id, { level: 'CM2' });

      expect(status).toBe(400);
      expect(body.code).toBe('FEE_NO_STUDENT');
      expect(await debtsOf(fee.id)).toEqual([]);
    });

    it('are those of today: neither gone nor deleted', async () => {
      const { schoolClass, pupils } = await office.classOf(1);
      await harness.addPupil(office.school, schoolClass, { status: StudentStatus.ALUMNI });
      await harness.addPupil(office.school, schoolClass, { deletedAt: new Date() });
      const fee = await office.fee();

      expect((await office.assign(fee.id, { classId: schoolClass.id })).body.created).toBe(1);
      expect((await debtsOf(fee.id)).map(({ studentId }) => studentId)).toEqual([pupils[0]!.id]);
    });

    it.each([
      ['nobody is named', {}],
      ['both a class and a level are', { classId: 'one', level: 'CP' }],
    ])('must be said: refused when %s', async (_, target) => {
      const fee = await office.fee();

      const { status, body } = await office.assign(fee.id, target);

      expect(status).toBe(400);
      expect(body.code).toBe('FEE_TARGET_REQUIRED');
    });

    it('cannot be those of another school', async () => {
      const neighbour = await FeeOffice.open(harness);
      const { schoolClass } = await neighbour.classOf(1);
      const fee = await office.fee();
      const theirs = await neighbour.fee();

      expect((await office.assign(fee.id, { classId: schoolClass.id })).status).toBe(404);
      expect((await office.assign(theirs.id, { classId: schoolClass.id })).status).toBe(404);
      expect(await debtsOf(fee.id)).toEqual([]);
      expect(await debtsOf(theirs.id)).toEqual([]);
    });
  });

  describe('The year', () => {
    it('is the one of the fee: a class of another year is refused', async () => {
      const { schoolClass } = await office.classOf(1, { schoolYear: NEXT_YEAR });
      const fee = await office.fee();

      const { status, body } = await office.assign(fee.id, { classId: schoolClass.id });

      expect(status).toBe(400);
      expect(body).toMatchObject({ code: 'FEE_YEAR_MISMATCH', schoolYear: currentSchoolYear() });
      expect(await debtsOf(fee.id)).toEqual([]);
    });

    it('cannot be changed by a page opened before this rule', async () => {
      const { schoolClass } = await office.classOf(2);
      const fee = await office.fee();
      const target = { classId: schoolClass.id };
      await office.assign(fee.id, { ...target, schoolYear: currentSchoolYear() });

      const { body } = await office.assign(fee.id, { ...target, schoolYear: NEXT_YEAR });

      expect(body.code).toBe('FEE_YEAR_MISMATCH');
      expect(await debtsOf(fee.id)).toHaveLength(2);
    });

    it('sets apart two classes of the same level', async () => {
      const level = 'Grande section';
      const thisYear = await office.classOf(1, { level });
      await office.classOf(1, { level, schoolYear: NEXT_YEAR });
      const fee = await office.fee();

      await office.assign(fee.id, { level });

      expect((await debtsOf(fee.id)).map(({ studentId }) => studentId)).toEqual([
        thisYear.pupils[0]!.id,
      ]);
    });
  });

  describe('Once', () => {
    it('for each pupil: a second run only bills the newcomers', async () => {
      const { schoolClass } = await office.classOf(2);
      const fee = await office.fee();
      const terms = { classId: schoolClass.id, installments: 3 };
      await office.assign(fee.id, terms);
      const before = await debtsOf(fee.id);
      const newcomer = await harness.addPupil(office.school, schoolClass, { lastName: 'Zribi' });

      const { body } = await office.assign(fee.id, { ...terms, amount: 1200 });

      expect(body).toMatchObject({ created: 1, skipped: 2, total: 3 });
      const after = await debtsOf(fee.id);
      expect(after.filter(({ studentId }) => studentId !== newcomer.id)).toEqual(before);
    });

    it('when two directors press the button at the same instant', async () => {
      const { schoolClass } = await office.classOf(4);
      const fee = await office.fee();
      const colleague = await harness.account(office.school, UserRole.SCHOOL_ADMIN);
      const terms = { feeTypeId: fee.id, classId: schoolClass.id, installments: 2 };
      const press = (by: typeof colleague) =>
        harness.as(by).post('/api/billing/fee-assignments/bulk').send(terms).then();

      const answers = await Promise.all([press(office.direction), press(colleague)]);

      expect(answers.map(({ status }) => status)).toEqual([201, 201]);
      expect(answers.map(({ body }) => body.created).sort()).toEqual([0, 4]);
      const debts = await debtsOf(fee.id);
      expect(debts).toHaveLength(4);
      expect(debts.flatMap(({ installments }) => installments)).toHaveLength(8);
    });

    it('for a whole school of 600 pupils', async () => {
      const [first, second] = [
        await harness.addClass(office.school, { name: 'Tous A', level: 'Tous' }),
        await harness.addClass(office.school, { name: 'Tous B', level: 'Tous' }),
      ];
      await office.prisma.student.createMany({
        data: Array.from({ length: 600 }, (_, rank) => ({
          id: createId(),
          tenantId: office.school.id,
          firstName: `Élève ${rank}`,
          lastName: 'Trabelsi',
          dateOfBirth: new Date('2018-02-03'),
          sex: Sex.F,
          classId: rank % 2 ? first.id : second.id,
          classroom: rank % 2 ? first.name : second.name,
          parentEmail: '',
        })),
      });
      const fee = await office.fee({ defaultAmount: 80, recurrence: 'MONTHLY' });

      const { status, body } = await office.assign(fee.id, { level: 'Tous', installments: 12 });

      expect(status).toBe(201);
      expect(body).toMatchObject({ created: 600, skipped: 0, amountPerStudent: 960 });
      const where = { tenantId: office.school.id, assignment: { feeTypeId: fee.id } };
      const { _count, _sum } = await office.prisma.feeInstallment.aggregate({
        where,
        _count: true,
        _sum: { amount: true },
      });
      expect(_count).toBe(7200);
      expect(_sum.amount?.toNumber()).toBe(576_000);
    }, 40_000);
  });

  describe('The amount', () => {
    const givenTo = async (feeTerms: object, terms: object) => {
      const { schoolClass } = await office.classOf(1);
      const fee = await office.fee(feeTerms);
      const answer = await office.assign(fee.id, { classId: schoolClass.id, ...terms });
      const [debt] = await debtsOf(fee.id);
      return { answer, debt };
    };
    const partsOf = (debt: Awaited<ReturnType<typeof givenTo>>['debt']) =>
      debt?.installments.map(({ amount }) => amount.toNumber());

    it('is the one of the catalogue when none is sent', async () => {
      const { debt } = await givenTo({ defaultAmount: 100 }, { installments: 3 });

      expect(debt?.totalAmount.toNumber()).toBe(100);
      expect(partsOf(debt)).toEqual([33.334, 33.333, 33.333]);
    });

    it('is asked every month for a monthly fee', async () => {
      const { debt } = await givenTo(
        { name: 'Cantine', defaultAmount: 80, recurrence: 'MONTHLY' },
        { installments: 10 },
      );

      expect(debt?.totalAmount.toNumber()).toBe(800);
      expect(partsOf(debt)).toEqual(Array(10).fill(80));
    });

    it('is zero only when zero is typed: nothing is due', async () => {
      const { answer, debt } = await givenTo({}, { amount: 0, installments: 3 });

      expect(answer.body).toMatchObject({ created: 1, amountPerStudent: 0 });
      expect(debt).toMatchObject({ status: FeeAssignmentStatus.PAID, installments: [] });
    });

    it.each([
      ['an emptied one', ''],
      ['a text', '80'],
      ['less than zero', -5],
    ])('is refused when it is %s', async (_, amount) => {
      const { answer, debt } = await givenTo({}, { amount });

      expect(answer.status).toBe(400);
      expect(debt).toBeUndefined();
    });

    it('starts with the advance, due the same day', async () => {
      const { debt } = await givenTo({}, { advanceAmount: 300, installments: 2 });

      expect(partsOf(debt)).toEqual([300, 300, 300]);
      expect(debt?.installments.map(({ label }) => label)).toEqual([
        'Avance',
        'Tranche 1',
        'Tranche 2',
      ]);
      expect(debt?.installments[0]?.dueDate).toEqual(new Date(dayFromNow(0)));
    });

    it('cannot be less than the advance', async () => {
      const { answer, debt } = await givenTo({ defaultAmount: 90 }, { advanceAmount: 100 });

      expect(answer.status).toBe(400);
      expect(answer.body.code).toBe('FEE_ADVANCE_EXCEEDS_AMOUNT');
      expect(debt).toBeUndefined();
    });
  });

  describe('The days', () => {
    const daysOf = async (desk: FeeOffice, feeTerms: object, terms: object) => {
      const { schoolClass } = await desk.classOf(1);
      const fee = await desk.fee(feeTerms);
      const answer = await desk.assign(fee.id, { classId: schoolClass.id, ...terms });
      const [debt] = await debtsOf(fee.id);
      return {
        answer,
        days: debt?.installments.map(({ dueDate }) => dueDate.toISOString().slice(0, 10)),
      };
    };

    it('start on the 5th that comes', async () => {
      const { days } = await daysOf(office, {}, {});

      expect(days).toEqual([firstDueDateAfter(dayFromNow(0))]);
    });

    it('start on the day that is typed, then come every quarter for a quarterly fee', async () => {
      const first = `${currentSchoolYear().slice(5)}-01-31`;

      const { days } = await daysOf(
        office,
        { recurrence: 'TERM' },
        { firstDueDate: first, installments: 3 },
      );

      const year = first.slice(0, 4);
      expect(days).toEqual([`${year}-01-31`, `${year}-04-30`, `${year}-07-31`]);
    });

    it('cannot start more than a year away', async () => {
      const { answer, days } = await daysOf(office, {}, { firstDueDate: '2062-10-05' });

      expect(answer.body.code).toBe('FEE_DUE_DATE_TOO_FAR');
      expect(days).toBeUndefined();
    });

    it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
      'are those of the school, not of the server (%s)',
      async (timezone) => {
        const faraway = await FeeOffice.open(harness, { timezone });

        const { days } = await daysOf(faraway, {}, { advanceAmount: 900 });

        expect(days).toEqual([isoDateIn(timezone)]);
      },
    );
  });

  describe('Before confirming', () => {
    it('shows who will owe what, and writes nothing', async () => {
      const { schoolClass, pupils } = await office.classOf(3, { name: 'CE2-A' });
      const fee = await office.fee({ defaultAmount: 80, recurrence: 'MONTHLY' });
      await office.assign(fee.id, { classId: schoolClass.id });
      await office.prisma.feeAssignment.deleteMany({ where: { studentId: pupils[1]!.id } });

      const { status, body } = await office.post('fee-assignments/preview', {
        feeTypeId: fee.id,
        classId: schoolClass.id,
        installments: 2,
        firstDueDate: dayFromNow(10),
      });

      expect(status).toBe(200);
      expect(body).toEqual({
        students: [{ id: pupils[1]!.id, name: 'Adam CE2-A 2', className: 'CE2-A' }],
        alreadyAssigned: 2,
        cancelledBefore: [],
        perStudent: {
          total: 160,
          installments: [
            { label: 'Tranche 1', dueDate: dayFromNow(10), amount: 80 },
            { label: 'Tranche 2', dueDate: expect.any(String), amount: 80 },
          ],
        },
      });
      expect(await debtsOf(fee.id)).toHaveLength(2);
    });
  });

  it('refuses a fee that is no longer given', async () => {
    const { schoolClass } = await office.classOf(1);
    const fee = await office.fee();
    await office.patch(`fee-types/${fee.id}`, { active: false });

    const { status, body } = await office.assign(fee.id, { classId: schoolClass.id });

    expect(status).toBe(409);
    expect(body.code).toBe('FEE_TYPE_INACTIVE');
  });

  it('leaves one entry in the journal, with its author and every assignment made', async () => {
    const { schoolClass } = await office.classOf(3);
    const fee = await office.fee();
    await office.assign(fee.id, { classId: schoolClass.id, amount: 750, advanceAmount: 50 });
    await office.assign(fee.id, { classId: schoolClass.id });

    const traces = (await harness.traces(office.school, 'fee.assigned')).filter(
      ({ metadata }) => (metadata as { feeTypeId: string }).feeTypeId === fee.id,
    );

    expect(traces).toHaveLength(1);
    expect(traces[0]?.userId).toBe(office.direction.user.id);
    expect(traces[0]?.metadata).toMatchObject({
      name: 'Scolarité',
      classId: schoolClass.id,
      schoolYear: currentSchoolYear(),
      amountPerStudent: 750,
      advanceAmount: 50,
      created: 3,
      skipped: 0,
      assignmentIds: expect.arrayContaining((await debtsOf(fee.id)).map(({ id }) => id)),
    });
  });
});
