/**
 * A pupil who is archived no longer takes a place on the bus nor a meal, although
 * nothing is deleted: brought back, they find both again.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

const NEXT_YEAR = new Date().getFullYear() + 1;
const DAY = `${NEXT_YEAR}-03-10`;

describe('Archiving a pupil (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  /** What the school counts for the child: places on the bus, meals of the day, diets. */
  const counted = async () => {
    const { staff } = school;
    const [lines, meals, stats, diets, seats] = await Promise.all([
      staff.get('/bus-routes').expect(200),
      staff.get(`/canteen/reservations?date=${DAY}`).expect(200),
      staff.get(`/canteen/reservations/stats?from=${DAY}&to=${DAY}`).expect(200),
      staff.get('/meal-plans').expect(200),
      staff.get('/transport-assignments').expect(200),
    ]);
    return {
      onTheLine: lines.body.items[0].assignmentCount,
      meals: meals.body.length,
      mealsToCook: stats.body.perDay,
      diets: diets.body.items.length,
      seats: seats.body.items.length,
    };
  };

  beforeAll(async () => {
    harness = await AccountsHarness.start('archived-pupil');
    school = await openCareSchool(harness);
    const { staff, child } = school;
    const { body: line } = await staff
      .post('/bus-routes', { name: 'Ligne 1', departureTime: '07:15' })
      .expect(201);
    await staff
      .post('/transport-assignments', { studentId: child.id, routeId: line.id })
      .expect(201);
    await staff.post('/meal-plans', { studentId: child.id, regime: 'HALAL' }).expect(201);
    await staff.post('/canteen/reservations', { studentId: child.id, date: DAY }).expect(201);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  it('frees their place on the bus and their meals, and gives them back', async () => {
    const { direction, child } = school;
    const before = await counted();
    expect(before).toMatchObject({ onTheLine: 1, meals: 1, diets: 1, seats: 1 });

    await direction.delete(`/students/${child.id}`).expect(204);

    expect(await counted()).toEqual({
      onTheLine: 0,
      meals: 0,
      mealsToCook: [],
      diets: 0,
      seats: 0,
    });

    await direction.post(`/students/${child.id}/restore`, {}).expect(200);

    expect(await counted()).toEqual(before);
  });
});
