/**
 * The slots that families may book: who opens them, for whom, and when. A
 * teacher keeps their own agenda; the direction keeps everybody's.
 */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppointmentDesk, at } from './support/appointment-desk';
import { type Account, SchoolHarness } from './support/school-harness';

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;
const SLOTS = '/api/appointments/slots';

describe('Appointment slots (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let desk: AppointmentDesk;
  let direction: Account;
  let teacher: Account;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('appointment-slots');
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    direction = await harness.account(school, SCHOOL_ADMIN, person('Nadia', 'Zribi'));
    teacher = await harness.account(school, TEACHER, person('Amel', 'Trabelsi'));
    parent = await harness.account(school, PARENT, person('Sami', 'Gharbi'));
    desk = await AppointmentDesk.open(harness, direction);
  });

  const person = (firstName: string, lastName: string) => ({ firstName, lastName });

  const leave = ({ user }: Account) =>
    harness.prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });

  const strangerFrom = async (role: UserRole) => harness.account(await harness.openSchool(), role);

  describe('the people one may meet', () => {
    const staffFor = async (reader: Account) =>
      (await harness.as(reader).get('/api/appointments/staff').expect(200)).body;

    it('are the whole team for the direction, teachers included', async () => {
      await harness.account(school, STAFF, person('Karim', 'Ayari'));
      await leave(await harness.account(school, TEACHER));
      await strangerFrom(TEACHER);

      const team = await staffFor(direction);

      expect(team.map(({ lastName, role }: { lastName: string; role: string }) => [lastName, role]))
        // In the order of the names.
        .toEqual([
          ['Ayari', STAFF],
          ['Trabelsi', TEACHER],
          ['Zribi', SCHOOL_ADMIN],
        ]);
      expect(Object.keys(team[0]).sort()).toEqual(['firstName', 'id', 'lastName', 'role']);
    });

    it('are themselves for a teacher', async () => {
      expect(await staffFor(teacher)).toEqual([
        { id: teacher.user.id, firstName: 'Amel', lastName: 'Trabelsi', role: TEACHER },
      ]);
    });

    it('are not listed to families', async () => {
      await harness.as(parent).get('/api/appointments/staff').expect(403);
    });
  });

  describe('opening one', () => {
    it('is up to the direction, for a teacher', async () => {
      const { status, body } = await desk.openSlot(teacher, ['09:00', '09:20'], direction);

      expect(status).toBe(201);
      expect(body).toMatchObject({
        staffUserId: teacher.user.id,
        staffName: 'Amel Trabelsi',
        staffRole: TEACHER,
        startsAt: new Date(at('09:00')).toISOString(),
        isBooked: false,
      });
    });

    it('is up to a teacher, for themselves only', async () => {
      const colleague = await harness.account(school, TEACHER);

      const own = await desk.openSlot(teacher);
      const forColleague = await desk.openSlot(colleague, ['09:00', '09:20'], teacher);

      expect(own.status).toBe(201);
      expect(forColleague.status).toBe(403);
      expect(forColleague.body.code).toBe('SLOT_NOT_YOURS');
    });

    it.each([
      ['somebody of another school', () => strangerFrom(TEACHER)],
      ['a parent', async () => parent],
      [
        'somebody who left',
        async () => {
          const former = await harness.account(school, TEACHER);
          await leave(former);
          return former;
        },
      ],
    ])('is refused for %s', async (_who, whom) => {
      const { status, body } = await desk.openSlot(await whom(), ['09:00', '09:20'], direction);

      expect(status).toBe(404);
      expect(body.code).toBe('APPOINTMENT_STAFF_NOT_FOUND');
    });

    it.each([
      ['ends when it starts', at('09:00'), at('09:00'), 'INVALID_TIME_RANGE'],
      ['ends before it starts', at('09:00'), at('08:40'), 'INVALID_TIME_RANGE'],
      ['is over', '2026-01-05T09:00:00+01:00', '2026-01-05T09:20:00+01:00', 'SLOT_IN_PAST'],
      ['says no time zone', at('09:00').slice(0, 16), at('09:20').slice(0, 16), undefined],
      ['is no date at all', 'demain', 'après', undefined],
    ])('is refused when it %s', async (_what, startsAt, endsAt, code) => {
      const { status, body } = await harness
        .as(teacher)
        .post(SLOTS)
        .send({ staffUserId: teacher.user.id, startsAt, endsAt });

      expect(status).toBe(400);
      expect(body.code).toBe(code);
    });

    it.each([
      ['the same time', ['09:00', '09:20']],
      ['the end of another', ['09:10', '09:30']],
      ['a longer time around it', ['08:30', '10:00']],
    ] as [string, [string, string]][])('is refused over %s', async (_what, time) => {
      await desk.slotOf(teacher, ['09:00', '09:20']);

      const { status, body } = await desk.openSlot(teacher, time);

      expect(status).toBe(409);
      expect(body.code).toBe('SLOT_OVERLAP');
    });

    it('goes just before or after another, or at the time of a colleague', async () => {
      await desk.slotOf(teacher, ['09:00', '09:20']);

      expect((await desk.openSlot(teacher, ['08:40', '09:00'])).status).toBe(201);
      expect((await desk.openSlot(teacher, ['09:20', '09:40'])).status).toBe(201);
      expect((await desk.openSlot(direction, ['09:00', '09:20'])).status).toBe(201);
    });

    it('keeps one when the button is pressed twice', async () => {
      const answers = await Promise.all([desk.openSlot(teacher), desk.openSlot(teacher)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
    });
  });

  describe('those on offer', () => {
    it('tell families whom they would meet, without any address', async () => {
      await desk.slotOf(teacher);

      const { body } = await harness.as(parent).get(SLOTS).expect(200);

      expect(body).toHaveLength(1);
      expect(body[0]).toMatchObject({ staffName: 'Amel Trabelsi', staffRole: TEACHER });
      expect(JSON.stringify(body)).not.toContain('@');
    });

    it('leave out whoever left the school', async () => {
      const slot = await desk.slotOf(teacher);
      const kept = await desk.slotOf(direction);
      await leave(teacher);

      expect(await desk.freeSlots(parent)).toEqual([kept]);
      const { status, body } = await desk.book(parent, slot);
      expect(status).toBe(409);
      expect(body.code).toBe('SLOT_NOT_AVAILABLE');
    });

    it("are their own for a teacher, and everybody's for the direction", async () => {
      const own = await desk.slotOf(teacher, ['10:00', '10:20']);
      const other = await desk.slotOf(direction, ['09:00', '09:20']);

      expect(await desk.freeSlots(teacher)).toEqual([own]);
      expect(await desk.freeSlots(direction)).toEqual([other, own]);
    });
  });

  describe('taking one back', () => {
    const remove = (by: Account, id: string) => harness.as(by).delete(`${SLOTS}/${id}`).then();

    it('removes it from what families see', async () => {
      const slot = await desk.slotOf(teacher);

      expect((await remove(teacher, slot)).status).toBe(204);

      expect(await desk.freeSlots(parent)).toEqual([]);
      expect((await desk.openSlot(teacher)).status).toBe(201);
    });

    it('is refused once a family has booked it', async () => {
      const slot = await desk.slotOf(teacher);
      await desk.booked(parent, slot);

      const { status, body } = await remove(direction, slot);

      expect(status).toBe(409);
      expect(body.code).toBe('SLOT_BOOKED');
    });

    it('is up to its owner and to the direction of the school', async () => {
      const slot = await desk.slotOf(direction);

      expect((await remove(teacher, slot)).status).toBe(404);
      expect((await remove(await strangerFrom(SCHOOL_ADMIN), slot)).status).toBe(404);
      expect((await remove(parent, slot)).status).toBe(403);
      expect(await desk.freeSlots(parent)).toEqual([slot]);
    });

    it('leaves its cancelled appointment in the list of the family', async () => {
      const slot = await desk.slotOf(teacher);
      const appointment = await desk.booked(parent, slot);
      await desk.setStatus(teacher, appointment, 'CANCELLED');

      expect((await remove(teacher, slot)).status).toBe(204);

      expect(await desk.freeSlots(parent)).toEqual([]);
      const { body } = await harness.as(parent).get('/api/appointments/mine').expect(200);
      expect(body).toMatchObject([{ id: appointment, status: 'CANCELLED' }]);
      // Nothing is left of it in the agenda.
      expect((await desk.openSlot(teacher)).status).toBe(201);
    });
  });
});
