/**
 * How many meals of each diet the kitchen prepares over a period.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { StudentStatus, type Student } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import {
  closeCareSchools,
  createPupil,
  openCareSchool,
  type CareSchool,
} from './support/care-school';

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

  const PERIOD = 'from=2027-03-01&to=2027-03-05';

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
      [vegetarian, '2027-03-05'],
      [vegetarian, '2027-03-01'],
      [vegetarian, '2027-03-03'],
      [plain, '2027-03-01'],
      [suspended, '2027-03-03'],
      [gone, '2027-03-01'],
      [cancelled, '2027-03-01'],
      [absent, '2027-03-08'],
    ];
    for (const [pupil, date] of meals) await book(pupil, date);
    await harness.prisma.student.update({
      where: { id: gone.id },
      data: { status: StudentStatus.ALUMNI },
    });
    const { body: day } = await staff.get(
      `/canteen/reservations?date=2027-03-01&studentId=${cancelled.id}`,
    );
    await staff.patch(`/canteen/reservations/${day[0].id}`, { status: 'CANCELLED' }).expect(200);
    const { body: served } = await staff.get(
      `/canteen/reservations?date=2027-03-03&studentId=${vegetarian.id}`,
    );
    await staff.patch(`/canteen/reservations/${served[0].id}`, { status: 'SERVED' }).expect(200);

    const { body } = await staff.get(`/canteen/reservations/stats?${PERIOD}`).expect(200);

    expect(body).toEqual({
      perDay: [
        { date: '2027-03-01T00:00:00.000Z', count: 2 },
        { date: '2027-03-03T00:00:00.000Z', count: 2 },
        { date: '2027-03-05T00:00:00.000Z', count: 1 },
      ],
      regimes: [
        { regime: 'VEGETARIAN', count: 3 },
        { regime: 'STANDARD', count: 2 },
      ],
    });
  });

  it('is empty for a period without a meal', async () => {
    const { body } = await school.staff
      .get('/canteen/reservations/stats?from=2027-04-01&to=2027-04-30')
      .expect(200);

    expect(body).toEqual({ perDay: [], regimes: [] });
  });
});
