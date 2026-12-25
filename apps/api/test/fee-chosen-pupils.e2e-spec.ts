/** Giving a fee to some pupils of a class only: the canteen, the bus, one enrolment. */
import { createId } from '@paralleldrive/cuid2';
import { type Class, FeeAssignmentStatus, type Student } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { FeeOffice, type FeeType } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

describe('Giving a fee to some pupils only (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;
  let schoolClass: Class;
  let pupils: Student[];
  let fee: FeeType;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-chosen');
    office = await FeeOffice.open(harness);
  }, 60_000);

  beforeEach(async () => {
    ({ schoolClass, pupils } = await office.classOf(3));
    fee = await office.fee({ name: 'Cantine' });
  });

  afterAll(async () => {
    await harness.stop();
  });

  const giveTo = (studentIds: unknown, terms: object = {}) =>
    office.assign(fee.id, { classId: schoolClass.id, studentIds, ...terms });
  const owing = async () => {
    const rows = await office.prisma.feeAssignment.findMany({
      where: { feeTypeId: fee.id, status: { not: FeeAssignmentStatus.CANCELLED } },
    });
    return rows.map(({ studentId }) => studentId).sort();
  };
  const idsOf = (...chosen: Student[]) => chosen.map(({ id }) => id).sort();

  it('bills those who are named, and nobody else of the class', async () => {
    const [first, , third] = pupils as [Student, Student, Student];

    const { status, body } = await giveTo([first.id, third.id]);

    expect(status).toBe(201);
    expect(body).toMatchObject({ created: 2, skipped: 0, cancelled: 0, total: 2 });
    expect(await owing()).toEqual(idsOf(first, third));
  });

  it('works for a level too', async () => {
    const one = await office.classOf(1, { level: 'Choisis' });
    const other = await office.classOf(2, { level: 'Choisis' });
    const chosen = [one.pupils[0]!, other.pupils[1]!];

    await office.assign(fee.id, { level: 'Choisis', studentIds: chosen.map(({ id }) => id) });

    expect(await owing()).toEqual(idsOf(...chosen));
  });

  it('says before confirming who would owe it, among them only', async () => {
    const { body } = await office.post('fee-assignments/preview', {
      feeTypeId: fee.id,
      classId: schoolClass.id,
      installments: 1,
      studentIds: [pupils[1]!.id],
    });

    expect(body.students).toMatchObject([{ id: pupils[1]!.id }]);
    expect(await owing()).toEqual([]);
  });

  it('bills the others when the whole class is asked afterwards', async () => {
    await giveTo([pupils[0]!.id]);

    const { body } = await office.assign(fee.id, { classId: schoolClass.id });

    expect(body).toMatchObject({ created: 2, skipped: 1 });
    expect(await owing()).toEqual(idsOf(...pupils));
  });

  describe('leaves in the journal', () => {
    const traceOf = async (feeTypeId: string) => {
      const traces = await harness.traces(office.school, 'fee.assigned');
      const metadata = traces.map((trace) => trace.metadata as Record<string, unknown>);
      return metadata.filter((facts) => facts.feeTypeId === feeTypeId).at(-1);
    };

    it('who received it, by name when it is not the whole class', async () => {
      await giveTo([pupils[2]!.id, pupils[0]!.id]);

      expect(await traceOf(fee.id)).toMatchObject({
        classId: schoolClass.id,
        created: 2,
        skipped: 0,
        studentIds: [pupils[0]!.id, pupils[2]!.id],
      });
    });

    it('how many of the class had it already, even when only the others are named', async () => {
      await giveTo([pupils[0]!.id]);
      await giveTo([pupils[1]!.id, pupils[2]!.id]);

      expect(await traceOf(fee.id)).toMatchObject({
        created: 2,
        skipped: 1,
        studentIds: [pupils[1]!.id, pupils[2]!.id],
      });
    });

    it('only the class when everybody in it received the fee', async () => {
      await giveTo(pupils.map(({ id }) => id));

      const trace = await traceOf(fee.id);
      expect(trace).toMatchObject({ classId: schoolClass.id, created: 3, skipped: 0 });
      expect(trace).not.toHaveProperty('studentIds');
    });
  });

  it('leaves out who is not in the class, nor in the school', async () => {
    const elsewhere = await office.classOf(1);
    const neighbour = await (await FeeOffice.open(harness)).classOf(1);

    await giveTo([pupils[0]!.id, elsewhere.pupils[0]!.id, neighbour.pupils[0]!.id]);

    expect(await owing()).toEqual(idsOf(pupils[0]!));
  });

  it('is refused when none of them is in the class', async () => {
    const elsewhere = await office.classOf(1);

    const { status, body } = await giveTo([elsewhere.pupils[0]!.id]);

    expect(status).toBe(400);
    expect(body.code).toBe('FEE_NO_STUDENT');
    expect(await owing()).toEqual([]);
  });

  it('may name everybody of the biggest level, and no more', async () => {
    const named = (count: number) => [
      pupils[0]!.id,
      ...Array.from({ length: count - 1 }, createId),
    ];

    expect((await giveTo(named(3001))).status).toBe(400);
    expect((await giveTo(named(3000))).body).toMatchObject({ created: 1, total: 1 });
  });

  it.each([
    ['an empty list', []],
    ['something else than a list', 'tous'],
    ['nothing at all, written as such', null],
  ])('does not take %s for the whole class', async (_, studentIds) => {
    expect((await giveTo(studentIds)).status).toBe(400);
    expect(await owing()).toEqual([]);
  });
});
