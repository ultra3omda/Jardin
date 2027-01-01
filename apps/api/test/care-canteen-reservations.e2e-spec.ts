/**
 * Canteen reservations: every id received belongs to the school of the caller,
 * a day is a real day, and booking a whole class says what it really did.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { ReservationStatus, StudentStatus, type CanteenReservation } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import {
  closeCareSchools,
  createPupil,
  linkParent,
  openCareSchool,
  type CareSchool,
} from './support/care-school';
import { dayFromToday, isoDay } from './support/gradebook';

const FIRST_DAY_TO_COME = 10;

/**
 * A day to come, one for each test that needs its own: a pupil has one meal a day, and the
 * tests of what is over use the days around today. Written from today, so that no day is ever
 * reached by the calendar.
 */
const dayToCome = (rank: number): string => isoDay(dayFromToday(FIRST_DAY_TO_COME + rank));

describe('Canteen reservations (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;
  let otherSchool: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-reservations');
    school = await openCareSchool(harness);
    otherSchool = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  const reservationsOn = (date: string): Promise<CanteenReservation[]> =>
    harness.prisma.canteenReservation.findMany({ where: { date: new Date(date) } });

  const givenReservation = (
    { tenantId, staff }: CareSchool,
    studentId: string,
    date: string,
    status: ReservationStatus,
  ): Promise<CanteenReservation> =>
    harness.prisma.canteenReservation.create({
      data: {
        id: createId(),
        tenantId,
        studentId,
        date: new Date(date),
        status,
        createdById: staff.id,
      },
    });

  describe('ids of another school', () => {
    it('refuses a meal for a pupil of another school and leaves that school untouched', async () => {
      const day = dayToCome(0);
      const cancelled = await givenReservation(
        school,
        school.child.id,
        day,
        ReservationStatus.CANCELLED,
      );

      for (const caller of [otherSchool.staff, otherSchool.direction]) {
        const res = await caller.post('/canteen/reservations', {
          studentId: school.child.id,
          date: day,
        });
        expect(res.status).toBe(404);
        expect(res.body.code).toBe('STUDENT_NOT_FOUND');
      }

      expect(await reservationsOn(day)).toEqual([cancelled]);
    });

    it('creates nothing for a pupil of another school who has no meal that day', async () => {
      const day = dayToCome(1);
      await otherSchool.staff
        .post('/canteen/reservations', { studentId: school.child.id, date: day })
        .expect(404);

      expect(await reservationsOn(day)).toEqual([]);
    });

    it('refuses to book the class of another school', async () => {
      const day = dayToCome(1);
      const res = await otherSchool.staff.post('/canteen/reservations/class', {
        classId: school.classId,
        date: day,
      });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('CLASS_NOT_FOUND');
      expect(await reservationsOn(day)).toEqual([]);
    });

    it('refuses to change the meal of another school', async () => {
      const day = dayToCome(2);
      const reserved = await givenReservation(
        school,
        school.child.id,
        day,
        ReservationStatus.RESERVED,
      );

      const res = await otherSchool.staff.patch(`/canteen/reservations/${reserved.id}`, {
        status: 'CANCELLED',
      });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('RESERVATION_NOT_FOUND');
      expect(await reservationsOn(day)).toEqual([reserved]);
    });

    it('refuses to change or remove the dish of another school', async () => {
      const dish = await school.staff.post('/canteen/dishes', {
        name: 'Couscous',
        allergens: ['gluten'],
      });

      const changed = await otherSchool.staff.patch(`/canteen/dishes/${dish.body.id}`, {
        allergens: [],
      });
      const removed = await otherSchool.staff.delete(`/canteen/dishes/${dish.body.id}`);

      expect(changed.status).toBe(404);
      expect(changed.body.code).toBe('DISH_NOT_FOUND');
      expect(removed.status).toBe(404);
      const kept = await harness.prisma.dish.findFirstOrThrow({ where: { id: dish.body.id } });
      expect(kept.allergens).toEqual(['gluten']);
      expect(kept.deletedAt).toBeNull();
    });
  });

  describe('ids of another family', () => {
    it('refuses a parent a meal for a child who is not theirs, and books nothing', async () => {
      const day = dayToCome(6);
      for (const { parent } of [school, otherSchool]) {
        const res = await parent.post('/canteen/reservations', {
          studentId: school.classmate.id,
          date: day,
        });
        expect([res.status, res.body.code]).toEqual([404, 'STUDENT_NOT_FOUND']);
      }

      expect(await reservationsOn(day)).toEqual([]);
    });

    it('refuses a parent the meal of another family, whatever they ask for', async () => {
      const day = dayToCome(7);
      const reserved = await givenReservation(
        school,
        school.classmate.id,
        day,
        ReservationStatus.RESERVED,
      );

      for (const { parent } of [school, otherSchool]) {
        for (const status of Object.values(ReservationStatus)) {
          const res = await parent.patch(`/canteen/reservations/${reserved.id}`, { status });
          expect([res.status, res.body.code]).toEqual([404, 'RESERVATION_NOT_FOUND']);
        }
      }

      expect(await reservationsOn(day)).toEqual([reserved]);
    });
  });

  describe('pupils who are no longer there', () => {
    it.each([
      ['unknown', () => Promise.resolve({ id: createId() })],
      ['removed', () => createPupil(harness, school.tenantId, { deletedAt: new Date() })],
      ['graduated', () => createPupil(harness, school.tenantId, { status: StudentStatus.ALUMNI })],
    ])('refuses a meal for a pupil who is %s', async (_state, pupil) => {
      const { id } = await pupil();

      const res = await school.staff.post('/canteen/reservations', {
        studentId: id,
        date: dayToCome(3),
      });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('STUDENT_NOT_FOUND');
    });
  });

  describe('a parent with several children', () => {
    it('reads the meals of the child they ask for, not those of the others', async () => {
      const { tenantId, parent, child, classmate } = school;
      const sibling = await createPupil(harness, tenantId);
      await linkParent(harness, tenantId, parent, sibling);
      const reserved = ReservationStatus.RESERVED;
      const day = dayToCome(5);
      const own = await givenReservation(school, child.id, day, reserved);
      const other = await givenReservation(school, sibling.id, day, reserved);
      await givenReservation(school, classmate.id, day, reserved);

      const readIds = async (query: string): Promise<string[]> => {
        const res = await parent.get(`/canteen/reservations?date=${day}${query}`).expect(200);
        return res.body.map((row: { id: string }) => row.id).sort();
      };

      expect(await readIds(`&studentId=${child.id}`)).toEqual([own.id]);
      expect(await readIds(`&studentId=${classmate.id}`)).toEqual([]);
      expect(await readIds('')).toEqual([own.id, other.id].sort());
    });
  });

  describe('what is over', () => {
    const YESTERDAY = isoDay(dayFromToday(-2));

    it('is no longer for a parent to change', async () => {
      const { parent, child } = school;
      const eaten = await givenReservation(school, child.id, YESTERDAY, ReservationStatus.RESERVED);

      const cancelled = await parent.patch(`/canteen/reservations/${eaten.id}`, {
        status: 'CANCELLED',
      });
      const booked = await parent.post('/canteen/reservations', {
        studentId: child.id,
        date: isoDay(dayFromToday(-3)),
      });

      expect([cancelled.status, cancelled.body.code]).toEqual([409, 'MEAL_DAY_OVER']);
      expect([booked.status, booked.body.code]).toEqual([409, 'MEAL_DAY_OVER']);
      expect(await reservationsOn(YESTERDAY)).toEqual([eaten]);
      expect(await reservationsOn(isoDay(dayFromToday(-3)))).toEqual([]);
    });

    it('can still be corrected by the canteen', async () => {
      const { staff, classmate } = school;
      const meal = await givenReservation(
        school,
        classmate.id,
        YESTERDAY,
        ReservationStatus.RESERVED,
      );

      await staff.patch(`/canteen/reservations/${meal.id}`, { status: 'CANCELLED' }).expect(200);
    });

    it('is a meal already served, even today', async () => {
      const { parent, child } = school;
      const served = await givenReservation(
        school,
        child.id,
        isoDay(dayFromToday(5)),
        ReservationStatus.SERVED,
      );

      const res = await parent.patch(`/canteen/reservations/${served.id}`, { status: 'CANCELLED' });

      expect([res.status, res.body.code]).toEqual([409, 'MEAL_ALREADY_SERVED']);
    });
  });

  describe('days', () => {
    it.each(['demain', '2027-02-30', '2027-01-08T12:00:00.000Z', ''])(
      'refuses "%s" as the day of a meal',
      async (date) => {
        const { staff, child, classId } = school;
        await staff.post('/canteen/reservations', { studentId: child.id, date }).expect(400);
        await staff.post('/canteen/reservations/class', { classId, date }).expect(400);
      },
    );

    it('refuses a list or a period with a day that does not exist', async () => {
      await school.staff.get('/canteen/reservations?date=demain').expect(400);
      await school.staff
        .get('/canteen/reservations/stats?from=2027-01-01&to=2027-02-30')
        .expect(400);
      await school.staff.get('/canteen/reservations/stats').expect(400);
    });
  });

  describe('a whole class', () => {
    const DAY = dayToCome(4);

    it('books the pupils without a meal, leaves the cancelled ones and says so', async () => {
      const { staff, child, classId, tenantId } = school;
      await createPupil(harness, tenantId, { classId, deletedAt: new Date() });
      await createPupil(harness, tenantId, { classId, status: StudentStatus.ALUMNI });
      const cancelled = await givenReservation(school, child.id, DAY, ReservationStatus.CANCELLED);

      const first = await staff.post('/canteen/reservations/class', { classId, date: DAY });
      const again = await staff.post('/canteen/reservations/class', { classId, date: DAY });

      expect(first.status).toBe(201);
      expect(first.body).toEqual({ created: 1, alreadyReserved: 0, cancelled: 1, total: 2 });
      expect(again.body).toEqual({ created: 0, alreadyReserved: 1, cancelled: 1, total: 2 });
      const rows = await reservationsOn(DAY);
      expect(rows).toHaveLength(2);
      expect(rows).toContainEqual(cancelled);
      expect(rows.find((r) => r.id !== cancelled.id)).toMatchObject({
        studentId: school.classmate.id,
        status: 'RESERVED',
        createdById: staff.id,
      });
    });
  });
});
