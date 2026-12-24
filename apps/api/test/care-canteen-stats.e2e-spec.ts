/**
 * How many meals of each diet the kitchen prepares over a period.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { StudentStatus, type Student } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import {
  closeCareSchools,
  createPupil,
  openCareSchool,
  type CareSchool,
} from './support/care-school';
import { dayFromToday, isoDay } from './support/gradebook';

describe('Meals by diet (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-stats');
    school = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  const book = async (pupil: Student, date: string): Promise<void> => {
    await school.staff.post('/canteen/reservations', { studentId: pupil.id, date }).expect(201);
  };

  /** Days to come, so that the calendar never catches up with this spec. */
  const [first, third, fifth, later] = [30, 32, 34, 37].map((offset) =>
    isoDay(dayFromToday(offset)),
  ) as [string, string, string, string];
  const PERIOD = `from=${first}&to=${fifth}`;

  it('counts the meals booked in the period, not the diets of the school', async () => {
    const { staff, tenantId } = school;
    const pupils = [];
    for (const lastName of ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six']) {
      pupils.push(await createPupil(harness, tenantId, { lastName }));
    }
    const [vegetarian, plain, suspended, absent, gone, cancelled] = pupils as [
      Student,
      Student,
      Student,
      Student,
      Student,
      Student,
    ];
    const giveDiet = (pupil: Student, regime: string, active = true) =>
      staff.post('/meal-plans', { studentId: pupil.id, regime, active }).expect(201);
    await giveDiet(vegetarian, 'VEGETARIAN');
    await giveDiet(suspended, 'NO_PORK', false);
    await giveDiet(absent, 'VEGETARIAN');
    await giveDiet(gone, 'HALAL');
    await giveDiet(cancelled, 'HALAL');
    const meals: Array<[Student, string]> = [
      [vegetarian, fifth],
      [vegetarian, first],
      [vegetarian, third],
      [plain, first],
      [suspended, third],
      [gone, first],
      [cancelled, first],
      [absent, isoDay(dayFromToday(90))],
    ];
    for (const [pupil, date] of meals) await book(pupil, date);
    await harness.prisma.student.update({
      where: { id: gone.id },
      data: { status: StudentStatus.ALUMNI },
    });
    const { body: day } = await staff.get(
      `/canteen/reservations?date=${first}&studentId=${cancelled.id}`,
    );
    await staff.patch(`/canteen/reservations/${day[0].id}`, { status: 'CANCELLED' }).expect(200);
    const { body: served } = await staff.get(
      `/canteen/reservations?date=${third}&studentId=${vegetarian.id}`,
    );
    await staff.patch(`/canteen/reservations/${served[0].id}`, { status: 'SERVED' }).expect(200);

    const { body } = await staff.get(`/canteen/reservations/stats?${PERIOD}`).expect(200);

    expect(body).toEqual({
      perDay: [
        { date: `${first}T00:00:00.000Z`, count: 2 },
        { date: `${third}T00:00:00.000Z`, count: 2 },
        { date: `${fifth}T00:00:00.000Z`, count: 1 },
      ],
      regimes: [
        { regime: 'VEGETARIAN', count: 3 },
        { regime: 'STANDARD', count: 2 },
      ],
    });
  });

  it('keeps the meals already eaten by those who have left since', async () => {
    const { tenantId, staff } = school;
    const day = isoDay(dayFromToday(-20));
    const left = await createPupil(harness, tenantId, { status: StudentStatus.ALUMNI });
    const archived = await createPupil(harness, tenantId, { deletedAt: new Date() });
    await harness.prisma.canteenReservation.createMany({
      data: [left, archived].map(({ id: studentId }) => ({
        id: createId(),
        tenantId,
        studentId,
        date: new Date(day),
        createdById: staff.id,
      })),
    });

    const stats = await staff.get(`/canteen/reservations/stats?from=${day}&to=${day}`).expect(200);
    const meals = await staff.get(`/canteen/reservations?date=${day}`).expect(200);

    expect(stats.body.perDay).toEqual([{ date: `${day}T00:00:00.000Z`, count: 2 }]);
    expect(meals.body).toHaveLength(2);
  });

  it('is empty for a period without a meal', async () => {
    const { body } = await school.staff
      .get(`/canteen/reservations/stats?from=${later}&to=${isoDay(dayFromToday(60))}`)
      .expect(200);

    expect(body).toEqual({ perDay: [], regimes: [] });
  });
});
