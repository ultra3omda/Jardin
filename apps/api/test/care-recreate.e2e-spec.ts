/**
 * Deleting an entry then creating it again: health record, diet, menu of a day,
 * bus assignment. The unique keys also cover removed rows, so the removed row
 * has to come back, with the new content only.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { TransportDirection } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

const ALREADY_SEATED = {
  code: 'ASSIGNMENT_ALREADY_EXISTS',
  message: 'Cet élève a déjà une place sur cette ligne pour ce trajet.',
};

describe('Creating again what was deleted (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-recreate');
    school = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  it('brings a health record back with the new content only', async () => {
    const { staff, direction, child } = school;
    const first = await staff.post('/health-records', {
      studentId: child.id,
      allergies: 'Arachides',
      medications: 'Ventoline',
      notes: 'Ancienne note',
    });
    expect(first.status).toBe(201);
    await staff.delete(`/health-records/${first.body.id}`).expect(204);

    const second = await direction.post('/health-records', {
      studentId: child.id,
      allergies: 'Gluten',
    });

    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({
      allergies: 'Gluten',
      medications: null,
      notes: null,
      updatedById: direction.id,
    });
    expect(Date.parse(second.body.createdAt)).toBeGreaterThan(Date.parse(first.body.createdAt));
    const list = await staff.get('/health-records');
    expect(list.body.items).toEqual([second.body]);
  });

  it('still refuses a second live health record for the same pupil', async () => {
    const res = await school.staff.post('/health-records', {
      studentId: school.child.id,
      allergies: 'Lait',
    });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      code: 'HEALTH_RECORD_ALREADY_EXISTS',
      message: "Cet élève a déjà un dossier de santé. Complétez-le au lieu d'en créer un autre.",
    });
    const list = await school.staff.get('/health-records');
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].allergies).toBe('Gluten');
  });

  it('brings a diet back with the new content only', async () => {
    const { staff, child } = school;
    const first = await staff.post('/meal-plans', {
      studentId: child.id,
      regime: 'VEGETARIAN',
      allergies: 'Œufs',
      active: false,
      notes: 'Ancienne note',
    });
    expect(first.status).toBe(201);
    await staff.delete(`/meal-plans/${first.body.id}`).expect(204);

    const second = await staff.post('/meal-plans', { studentId: child.id });

    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({
      regime: 'STANDARD',
      allergies: null,
      active: true,
      notes: null,
    });
    const list = await staff.get('/meal-plans');
    expect(list.body.items).toEqual([second.body]);

    const duplicate = await staff.post('/meal-plans', { studentId: child.id });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body).toEqual({
      code: 'MEAL_PLAN_ALREADY_EXISTS',
      message: "Cet élève a déjà un régime alimentaire. Modifiez-le au lieu d'en créer un autre.",
    });
  });

  it('brings the menu of a day back with the new content only', async () => {
    const { staff } = school;
    const first = await staff.post('/canteen-menus', {
      date: '2027-01-11',
      starter: 'Salade',
      main: 'Couscous',
      dessert: 'Yaourt',
    });
    expect(first.status).toBe(201);
    await staff.delete(`/canteen-menus/${first.body.id}`).expect(204);

    const second = await staff.post('/canteen-menus', { date: '2027-01-11', main: 'Lentilles' });

    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({
      date: '2027-01-11',
      starter: null,
      main: 'Lentilles',
      dessert: null,
    });
    const list = await staff.get('/canteen-menus');
    expect(list.body.items).toEqual([second.body]);

    const duplicate = await staff.post('/canteen-menus', { date: '2027-01-11', main: 'Pizza' });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body).toEqual({
      code: 'CANTEEN_MENU_ALREADY_EXISTS',
      message: "Un menu existe déjà pour ce jour. Modifiez-le au lieu d'en créer un autre.",
    });
  });

  describe('a seat on a bus line', () => {
    let routeId: string;
    let stopId: string;

    beforeAll(async () => {
      const route = await school.staff.post('/bus-routes', {
        name: 'Ligne 2',
        departureTime: '07:15',
        stops: [{ name: 'Place du marché', order: 0 }],
      });
      expect(route.status).toBe(201);
      routeId = route.body.id;
      stopId = route.body.stops[0].id;
    });

    it('is given back to a pupil removed from the line, without the former stop', async () => {
      const { staff, parent, child } = school;
      const first = await staff.post('/transport-assignments', {
        studentId: child.id,
        routeId,
        stopId,
        direction: 'BOTH',
      });
      expect(first.status).toBe(201);
      await staff.delete(`/transport-assignments/${first.body.id}`).expect(204);

      const second = await staff.post('/transport-assignments', { studentId: child.id, routeId });

      expect(second.status).toBe(201);
      expect(second.body).toMatchObject({ studentId: child.id, stopId: null, direction: 'BOTH' });
      const seenByParent = await parent.get('/transport-assignments');
      expect(seenByParent.body.items).toEqual([second.body]);

      const duplicate = await staff.post('/transport-assignments', {
        studentId: child.id,
        routeId,
      });
      expect(duplicate.status).toBe(400);
      expect(duplicate.body).toEqual(ALREADY_SEATED);
    });

    it('can change to a direction the pupil had before', async () => {
      const { staff, classmate } = school;
      const seat = (direction: TransportDirection) =>
        staff.post('/transport-assignments', { studentId: classmate.id, routeId, direction });
      const morning = await seat('MORNING');
      await staff.delete(`/transport-assignments/${morning.body.id}`).expect(204);
      const evening = await seat('EVENING');

      const moved = await staff.patch(`/transport-assignments/${evening.body.id}`, {
        direction: 'MORNING',
      });

      expect(moved.status).toBe(200);
      expect(moved.body).toMatchObject({ id: evening.body.id, direction: 'MORNING' });
      const list = await staff.get(`/transport-assignments?studentId=${classmate.id}`);
      expect(list.body.items).toEqual([moved.body]);
    });

    it('refuses to change to a direction the pupil already has', async () => {
      const { staff, classmate } = school;
      const evening = await staff.post('/transport-assignments', {
        studentId: classmate.id,
        routeId,
        direction: 'EVENING',
      });

      const res = await staff.patch(`/transport-assignments/${evening.body.id}`, {
        direction: 'MORNING',
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(ALREADY_SEATED);
      const kept = await staff.get(`/transport-assignments/${evening.body.id}`);
      expect(kept.body.direction).toBe('EVENING');
    });
  });
});
