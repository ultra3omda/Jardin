/**
 * What the kitchen reads before it serves: the diet and the allergies of each
 * child who eats, wherever they were written, and the dishes of the day that
 * they should not be given. Then how many meals of each diet to prepare.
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

describe('Allergies and diets in the kitchen (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;
  let other: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-kitchen');
    [school, other] = [await openCareSchool(harness), await openCareSchool(harness)];
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  const addDish = async (by: CareSchool, dish: object): Promise<string> => {
    const res = await by.staff.post('/canteen/dishes', dish).expect(201);
    return res.body.id;
  };

  const book = async (pupil: Student, date: string): Promise<void> => {
    await school.staff.post('/canteen/reservations', { studentId: pupil.id, date }).expect(201);
  };

  describe('the dishes of a menu', () => {
    it('shows the dishes attached to the menu and the union of their allergens', async () => {
      const { staff, parent } = school;
      const couscous = await addDish(school, { name: 'Couscous', allergens: ['gluten', ' '] });
      const cream = await addDish(school, {
        name: 'Crème caramel',
        allergens: ['Lait', 'œufs', 'lait'],
      });

      const { body: menu } = await staff
        .post('/canteen-menus', { date: '2027-01-11', dishIds: [cream, couscous] })
        .expect(201);

      const dishes = [
        { id: cream, name: 'Crème caramel', allergens: ['Lait', 'œufs'] },
        { id: couscous, name: 'Couscous', allergens: ['gluten'] },
      ];
      expect(menu).toMatchObject({ dishes, allergens: ['gluten', 'Lait', 'œufs'] });
      const { body: read } = await parent.get(`/canteen-menus/${menu.id}`).expect(200);
      expect(read).toEqual(menu);
      const { body: list } = await parent.get('/canteen-menus?from=2027-01-11&to=2027-01-11');
      expect(list.items).toEqual([menu]);
    });

    it('keeps a dish removed from the catalogue on the menus that serve it', async () => {
      const { staff } = school;
      const soup = await addDish(school, { name: 'Soupe', allergens: ['céleri'] });
      const { body: menu } = await staff
        .post('/canteen-menus', { date: '2027-01-12', dishIds: [soup] })
        .expect(201);
      await staff.delete(`/canteen/dishes/${soup}`).expect(200);

      const { body: saved } = await staff
        .patch(`/canteen-menus/${menu.id}`, { main: 'Soupe du jour', dishIds: [soup] })
        .expect(200);
      const elsewhere = await staff.post('/canteen-menus', {
        date: '2027-01-13',
        dishIds: [soup],
      });

      expect(saved.dishes).toEqual([{ id: soup, name: 'Soupe', allergens: ['céleri'] }]);
      expect([elsewhere.status, elsewhere.body.code]).toEqual([404, 'DISH_NOT_FOUND']);
    });

    it('refuses the dish of another school and changes nothing', async () => {
      const { staff } = school;
      const own = await addDish(school, { name: 'Riz' });
      const foreign = await addDish(other, { name: 'Plat voisin', allergens: ['lait'] });
      const { body: menu } = await staff
        .post('/canteen-menus', { date: '2027-01-14', dishIds: [own] })
        .expect(201);

      const created = await staff.post('/canteen-menus', {
        date: '2027-01-15',
        dishIds: [own, foreign],
      });
      const changed = await staff.patch(`/canteen-menus/${menu.id}`, { dishIds: [foreign] });

      expect([created.status, created.body.code]).toEqual([404, 'DISH_NOT_FOUND']);
      expect([changed.status, changed.body.code]).toEqual([404, 'DISH_NOT_FOUND']);
      const { body: kept } = await staff.get(`/canteen-menus/${menu.id}`).expect(200);
      expect(kept).toEqual(menu);
      const { body: day } = await staff.get('/canteen-menus?from=2027-01-15&to=2027-01-15');
      expect(day.items).toEqual([]);
    });

    it('leaves the dishes alone when a change does not speak of them, and can remove them', async () => {
      const { staff } = school;
      const rice = await addDish(school, { name: 'Riz' });
      const { body: menu } = await staff
        .post('/canteen-menus', { date: '2027-01-16', dishIds: [rice] })
        .expect(201);

      const renamed = await staff
        .patch(`/canteen-menus/${menu.id}`, { main: 'Riz sauté' })
        .expect(200);
      const emptied = await staff.patch(`/canteen-menus/${menu.id}`, { dishIds: [] }).expect(200);

      expect(renamed.body.dishes).toHaveLength(1);
      expect(emptied.body).toMatchObject({ dishes: [], allergens: [], main: 'Riz sauté' });
    });
  });

  describe('the meals of a day', () => {
    const DAY = '2027-02-01';

    beforeAll(async () => {
      const { staff, child, classmate, tenantId, classId } = school;
      const noted = await createPupil(harness, tenantId, { lastName: 'Trabelsi', classId });
      const dish = await addDish(school, {
        name: 'Gâteau aux dattes',
        allergens: ['Fruits à coque'],
        ingredients: ['farine', 'dattes', 'amandes'],
      });
      await staff
        .post('/canteen-menus', { date: DAY, main: 'Tajine de thon', dishIds: [dish] })
        .expect(201);
      await staff
        .post('/meal-plans', {
          studentId: child.id,
          regime: 'VEGETARIAN',
          allergies: 'Noisettes',
          notes: 'Pas de viande le vendredi',
        })
        .expect(201);
      await staff
        .post('/health-records', {
          studentId: child.id,
          allergies: 'Arachides, poisson',
          dietaryRestrictions: 'Sans sel',
          chronicConditions: 'Asthme confidentiel',
        })
        .expect(201);
      await staff
        .post('/health-records', { studentId: classmate.id, allergies: 'Aucune' })
        .expect(201);
      for (const pupil of [child, classmate, noted]) await book(pupil, DAY);
    });

    it('gives the diet, the allergies with their source, and the dishes to check', async () => {
      const { body } = await school.staff.get(`/canteen/reservations?date=${DAY}`).expect(200);

      expect(body.map((meal: { studentName: string }) => meal.studentName)).toEqual([
        'Nour Ayari',
        'Prénom Trabelsi',
        'Élyès Zouari',
      ]);
      expect(body[2]).toMatchObject({
        studentId: school.child.id,
        status: 'RESERVED',
        className: 'CP Jasmin',
        regime: 'VEGETARIAN',
        dietNotes: 'Pas de viande le vendredi',
        allergies: [
          { source: 'MEAL_PLAN', text: 'Noisettes' },
          { source: 'HEALTH_RECORD', text: 'Arachides, poisson' },
          { source: 'DIETARY_RESTRICTIONS', text: 'Sans sel' },
        ],
        warnings: [
          { dish: 'Gâteau aux dattes', contains: 'Fruits à coque', allergy: 'Noisettes' },
          { dish: 'Tajine de thon', contains: 'Tajine de thon', allergy: 'poisson' },
        ],
      });
      const plain = { regime: 'STANDARD', dietNotes: null, allergies: [], warnings: [] };
      expect(body[0]).toMatchObject(plain);
      expect(body[1]).toMatchObject(plain);
      expect(JSON.stringify(body)).not.toContain('Asthme');
    });

    it('gives a parent the same for their own child only', async () => {
      const { body } = await school.parent.get(`/canteen/reservations?date=${DAY}`).expect(200);

      expect(body).toHaveLength(1);
      expect(body[0].studentId).toBe(school.child.id);
      expect(body[0].warnings).toHaveLength(2);
    });

    it('forgets the diet that is suspended, never the allergy written with it', async () => {
      const { staff, classmate } = school;
      const { body: plan } = await staff
        .post('/meal-plans', { studentId: classmate.id, regime: 'HALAL', allergies: 'Lait' })
        .expect(201);
      const read = async () => {
        const { body } = await staff.get(
          `/canteen/reservations?date=${DAY}&studentId=${classmate.id}`,
        );
        return body[0];
      };
      const allergies = [{ source: 'MEAL_PLAN', text: 'Lait' }];
      expect(await read()).toMatchObject({ regime: 'HALAL', allergies });

      await staff.patch(`/meal-plans/${plan.id}`, { active: false }).expect(200);
      expect(await read()).toMatchObject({ regime: 'STANDARD', allergies });

      await staff.delete(`/meal-plans/${plan.id}`).expect(204);
      expect(await read()).toMatchObject({ regime: 'STANDARD', allergies: [] });
    });

    it('warns of nothing once the menu is removed', async () => {
      const { staff, child } = school;
      const date = '2027-02-02';
      const dish = await addDish(school, { name: 'Pain de noix', allergens: ['noix'] });
      const { body: menu } = await staff
        .post('/canteen-menus', { date, dishIds: [dish] })
        .expect(201);
      await book(child, date);
      const url = `/canteen/reservations?date=${date}`;
      const before = await staff.get(url).expect(200);

      await staff.delete(`/canteen-menus/${menu.id}`).expect(204);
      const after = await staff.get(url).expect(200);

      expect(before.body[0].warnings).toHaveLength(1);
      expect(after.body[0].warnings).toEqual([]);
      expect(after.body[0].allergies).toHaveLength(3);
    });
  });

  describe('meals by diet', () => {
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
});
