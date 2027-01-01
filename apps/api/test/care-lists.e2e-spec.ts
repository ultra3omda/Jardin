/**
 * The lists of the health, canteen and transport modules: nothing is cut in
 * silence, a pupil is found by name, and those who left are no longer listed.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { Sex, StudentStatus, type Student } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import {
  Caller,
  closeCareSchools,
  createPupil,
  openCareSchool,
  type CareSchool,
} from './support/care-school';
import { dayFromToday, isoDay } from './support/gradebook';

interface Entry {
  id: string;
  studentId: string;
  studentName: string;
}

const LISTS = [
  '/health-records',
  '/infirmary-visits',
  '/vaccinations',
  '/meal-plans',
  '/transport-assignments',
] as const;
/**
 * A day to come, counted from today: those who left are taken off the meals still to be served,
 * not off the ones that were.
 */
const DAY = isoDay(dayFromToday(10));

describe('Lists of the care modules (e2e)', () => {
  let harness: AccountsHarness;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-lists');
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  /** One entry of every kind for a pupil, written as the application would. */
  async function giveOneOfEach(staff: Caller, routeId: string, pupil: Student): Promise<void> {
    const studentId = pupil.id;
    const visitedAt = `${DAY}T08:30:00.000Z`;
    await staff.post('/health-records', { studentId, allergies: 'Arachides' }).expect(201);
    await staff.post('/infirmary-visits', { studentId, visitedAt, reason: 'Chute' }).expect(201);
    await staff
      .post('/vaccinations', { studentId, vaccineName: 'ROR', administeredAt: '2026-10-05' })
      .expect(201);
    await staff.post('/meal-plans', { studentId, regime: 'VEGETARIAN' }).expect(201);
    await staff.post('/transport-assignments', { studentId, routeId }).expect(201);
    await staff.post('/canteen/reservations', { studentId, date: DAY }).expect(201);
  }

  const names = (items: Entry[]): string[] => items.map((item) => item.studentName);

  describe('a school with a few pupils', () => {
    let school: CareSchool;
    let removed: Student;
    let graduated: Student;

    beforeAll(async () => {
      school = await openCareSchool(harness);
      const { tenantId, staff, child, classmate, classId } = school;
      const line = await staff.post('/bus-routes', { name: 'Ligne 1', departureTime: '07:15' });
      const third = await createPupil(harness, tenantId, {
        firstName: 'amine',
        lastName: 'ben Salah',
        classId,
      });
      removed = await createPupil(harness, tenantId, { lastName: 'Partie', classId });
      graduated = await createPupil(harness, tenantId, { lastName: 'Diplômée', classId });
      for (const pupil of [child, classmate, third, removed, graduated]) {
        await giveOneOfEach(staff, line.body.id, pupil);
      }
      await harness.prisma.student.update({
        where: { id: removed.id },
        data: { deletedAt: new Date() },
      });
      await harness.prisma.student.update({
        where: { id: graduated.id },
        data: { status: StudentStatus.ALUMNI },
      });
    });

    it.each(LISTS)('%s says how many there are and gives them page by page', async (path) => {
      const all = await school.staff.get(path).expect(200);
      const first = await school.staff.get(`${path}?page=1&pageSize=2`).expect(200);
      const second = await school.staff.get(`${path}?page=2&pageSize=2`).expect(200);

      expect(all.body).toMatchObject({ total: 3, page: 1 });
      expect(first.body).toMatchObject({ total: 3, page: 1, pageSize: 2 });
      expect(first.body.items).toHaveLength(2);
      expect(second.body.items).toHaveLength(1);
      expect([...first.body.items, ...second.body.items]).toEqual(all.body.items);
    });

    it.each(['/health-records', '/meal-plans', '/transport-assignments'])(
      '%s follows the French order of the names',
      async (path) => {
        const { body } = await school.staff.get(path).expect(200);
        expect(names(body.items)).toEqual(['Nour Ayari', 'amine ben Salah', 'Élyès Zouari']);
      },
    );

    it.each(LISTS)('%s finds a pupil by name, accents and case aside', async (path) => {
      const { body } = await school.staff.get(`${path}?search=zouari%20ELYES`).expect(200);
      const nobody = await school.staff.get(`${path}?search=introuvable`).expect(200);

      expect(body.total).toBe(1);
      expect(names(body.items)).toEqual(['Élyès Zouari']);
      expect(nobody.body).toMatchObject({ items: [], total: 0 });
    });

    it.each(LISTS)('%s keeps a parent to their own children, search included', async (path) => {
      const { parent, child, classmate } = school;
      const own = await parent.get(path).expect(200);
      const searched = await parent.get(`${path}?search=nour`).expect(200);
      const asked = await parent.get(`${path}?studentId=${classmate.id}`).expect(200);

      expect(own.body.total).toBe(1);
      expect(own.body.items.map((item: Entry) => item.studentId)).toEqual([child.id]);
      expect(searched.body).toMatchObject({ items: [], total: 0 });
      expect(asked.body).toMatchObject({ items: [], total: 0 });
    });

    it.each(LISTS)('%s refuses an absurd page', async (path) => {
      await school.staff.get(`${path}?page=0`).expect(400);
      await school.staff.get(`${path}?page=1&pageSize=101`).expect(400);
    });

    it('keeps the history of a pupil who left within reach of the school', async () => {
      const { staff } = school;
      const visits = await staff.get(`/infirmary-visits?studentId=${removed.id}`).expect(200);

      expect(visits.body.total).toBe(1);
      await staff.get(`/infirmary-visits/${visits.body.items[0].id}`).expect(200);
    });

    it('leaves the pupils who left out of the meals of the day', async () => {
      const { body } = await school.staff.get(`/canteen/reservations?date=${DAY}`).expect(200);
      const ids = body.map((row: Entry) => row.studentId);

      expect(ids).toHaveLength(3);
      expect(ids).not.toContain(removed.id);
      expect(ids).not.toContain(graduated.id);
    });

    it.each([
      ['/health-records', {}],
      ['/infirmary-visits', { visitedAt: '2027-01-12T08:30:00.000Z', reason: 'Chute' }],
      ['/vaccinations', { vaccineName: 'ROR', administeredAt: '2026-10-05' }],
      ['/meal-plans', {}],
    ])('%s takes no new entry for a pupil who left', async (path, body) => {
      const { staff, tenantId } = school;
      const former = await createPupil(harness, tenantId, { status: StudentStatus.ALUMNI });

      const res = await staff.post(path, { studentId: former.id, ...body });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('STUDENT_NOT_FOUND');
    });
  });

  describe('a school of more than 500 pupils', () => {
    const PUPILS = 501;
    let staff: Caller;

    beforeAll(async () => {
      const { id: tenantId } = await harness.createSchool();
      staff = await Caller.signIn(harness, tenantId, 'STAFF');
      const ids = Array.from({ length: PUPILS }, () => createId());
      const number = (index: number): string => String(index + 1).padStart(3, '0');
      await harness.prisma.student.createMany({
        data: ids.map((id, index) => ({
          id,
          tenantId,
          firstName: 'Élève',
          lastName: `Numéro ${number(index)}`,
          dateOfBirth: new Date('2019-05-12'),
          sex: Sex.F,
          classroom: 'CP',
          parentEmail: harness.email('family'),
        })),
      });
      await harness.prisma.mealPlan.createMany({
        data: ids.map((studentId) => ({
          id: createId(),
          tenantId,
          studentId,
          allergies: 'Arachides',
        })),
      });
      await harness.prisma.canteenReservation.createMany({
        data: ids.map((studentId) => ({
          id: createId(),
          tenantId,
          studentId,
          date: new Date(DAY),
          createdById: staff.id,
        })),
      });
    });

    it('reaches the diet of the last pupil by page and by name', async () => {
      const last = await staff.get('/meal-plans?page=6&pageSize=100').expect(200);
      const found = await staff.get('/meal-plans?search=numero%20501').expect(200);

      expect(last.body).toMatchObject({ total: PUPILS, page: 6, pageSize: 100 });
      expect(names(last.body.items)).toEqual(['Élève Numéro 501']);
      expect(names(found.body.items)).toEqual(['Élève Numéro 501']);
    });

    it('gives the kitchen every meal of the day', async () => {
      const { body } = await staff.get(`/canteen/reservations?date=${DAY}`).expect(200);
      expect(body).toHaveLength(PUPILS);
    });
  });
});
