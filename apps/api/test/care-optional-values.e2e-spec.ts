/**
 * What a form leaves empty, and the time it was filled in: an emptied optional
 * field means "no value", a day must exist, and a time says in which zone it is.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

describe('Optional values and times of the care modules (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-values');
    school = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  describe('a vaccination without a next recall', () => {
    const vaccine = { vaccineName: 'ROR', administeredAt: '2026-10-05' };

    it.each([
      ['left empty in a form', { nextDueAt: '' }],
      ['null', { nextDueAt: null }],
      ['not sent', {}],
    ])('is recorded when the recall is %s', async (_how, recall) => {
      const res = await school.staff.post('/vaccinations', {
        studentId: school.child.id,
        ...vaccine,
        ...recall,
      });

      expect(res.status).toBe(201);
      expect(res.body.nextDueAt).toBeNull();
    });

    it.each(['', null])('loses its recall when the field comes back as %o', async (emptied) => {
      const { staff, child } = school;
      const created = await staff
        .post('/vaccinations', { studentId: child.id, ...vaccine, nextDueAt: '2027-10-05' })
        .expect(201);

      const changed = await staff.patch(`/vaccinations/${created.body.id}`, { nextDueAt: emptied });

      expect(created.body.nextDueAt).toBe('2027-10-05');
      expect(changed.status).toBe(200);
      expect(changed.body.nextDueAt).toBeNull();
    });
  });

  it('forgets the exit time of a visitor when the field is emptied', async () => {
    const { staff } = school;
    const created = await staff
      .post('/visitor-logs', {
        visitorName: 'Livreur',
        checkInAt: '2027-01-11T08:30:00.000Z',
        checkOutAt: '',
      })
      .expect(201);
    expect(created.body.checkOutAt).toBeNull();

    const path = `/visitor-logs/${created.body.id}`;
    const left = await staff.patch(path, { checkOutAt: '2027-01-11T09:00:00.000Z' }).expect(200);
    const corrected = await staff.patch(path, { checkOutAt: '' }).expect(200);

    expect(left.body.checkOutAt).toBe('2027-01-11T09:00:00.000Z');
    expect(corrected.body.checkOutAt).toBeNull();
  });

  it('forgets the return time of a line, the time of a stop and the stop of a pupil', async () => {
    const { staff, child } = school;
    const line = await staff
      .post('/bus-routes', {
        name: 'Ligne 1',
        departureTime: '07:15',
        returnTime: '',
        stops: [{ name: 'Place', order: 0, pickupTime: '' }],
      })
      .expect(201);
    expect(line.body.returnTime).toBeNull();
    expect(line.body.stops[0].pickupTime).toBeNull();

    const timed = await staff.patch(`/bus-routes/${line.body.id}`, { returnTime: '16:30' });
    const untimed = await staff.patch(`/bus-routes/${line.body.id}`, { returnTime: '' });
    expect(timed.body.returnTime).toBe('16:30');
    expect(untimed.status).toBe(200);
    expect(untimed.body.returnTime).toBeNull();

    const seat = await staff
      .post('/transport-assignments', {
        studentId: child.id,
        routeId: line.body.id,
        stopId: line.body.stops[0].id,
      })
      .expect(201);
    const elsewhere = await staff.patch(`/transport-assignments/${seat.body.id}`, { stopId: '' });
    expect(seat.body.stopName).toBe('Place');
    expect(elsewhere.status).toBe(200);
    expect(elsewhere.body.stopId).toBeNull();
  });

  describe('times', () => {
    // "09:30" alone is 09:30 in the server's zone, one hour off for a Tunisian school.
    const LOCAL = '2027-01-11T09:30';

    it.each([
      ['/infirmary-visits', { visitedAt: LOCAL, reason: 'Fièvre' }],
      ['/visitor-logs', { visitorName: 'Livreur', checkInAt: LOCAL }],
      [
        '/visitor-logs',
        { visitorName: 'Livreur', checkInAt: '2027-01-11T08:30:00Z', checkOutAt: LOCAL },
      ],
      ['/security-incidents', { type: 'OTHER', description: 'Portail ouvert', occurredAt: LOCAL }],
      ['/safety-drills', { type: 'FIRE', conductedAt: LOCAL }],
      ['/safety-drills', { type: 'FIRE', conductedAt: '2027-01-11' }],
    ])('refuses on %s a time without its zone: %o', async (path, body) => {
      const pupil = path === '/infirmary-visits' ? { studentId: school.child.id } : {};
      await school.staff.post(path, { ...pupil, ...body }).expect(400);
    });

    it('stores the moment meant, whatever the zone it is written in', async () => {
      const res = await school.staff
        .post('/safety-drills', { type: 'FIRE', conductedAt: '2027-01-11T09:30:00+01:00' })
        .expect(201);

      expect(res.body.conductedAt).toBe('2027-01-11T08:30:00.000Z');
      const path = `/safety-drills/${res.body.id}`;
      await school.staff.patch(path, { conductedAt: LOCAL }).expect(400);
      await school.staff.patch(path, { conductedAt: null }).expect(400);
    });
  });

  it.each(['false', null])('never takes %o for a yes or a no', async (active) => {
    const { staff, child, classmate } = school;
    const dish = await staff.post('/canteen/dishes', { name: 'Lablabi' }).expect(201);
    const diet = await staff.post('/meal-plans', { studentId: child.id }).expect(201);

    await staff.patch(`/canteen/dishes/${dish.body.id}`, { active }).expect(400);
    await staff.patch(`/meal-plans/${diet.body.id}`, { active }).expect(400);
    await staff.post('/meal-plans', { studentId: classmate.id, active: 'false' }).expect(400);

    const { body: dishes } = await staff.get('/canteen/dishes').expect(200);
    expect(dishes).toContainEqual(expect.objectContaining({ id: dish.body.id, active: true }));
    const { body: diets } = await staff.get('/meal-plans').expect(200);
    expect(diets.items).toEqual([diet.body]);
    const no = await staff.patch(`/meal-plans/${diet.body.id}`, { active: false }).expect(200);
    expect(no.body.active).toBe(false);
    await staff.delete(`/meal-plans/${diet.body.id}`).expect(204);
  });

  it.each([
    ['/canteen-menus', { date: '2027-02-30', main: 'Couscous' }],
    ['/vaccinations', { vaccineName: 'ROR', administeredAt: '2026-02-30' }],
  ])('refuses on %s a day that does not exist', async (path, body) => {
    const pupil = path === '/vaccinations' ? { studentId: school.child.id } : {};
    await school.staff.post(path, { ...pupil, ...body }).expect(400);
  });
});
