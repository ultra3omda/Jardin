/**
 * From the request of a family to the end of the appointment: who may do what
 * with it, who sees it, and what becomes of its slot when it is cancelled.
 */
import { createId } from '@paralleldrive/cuid2';
import { type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppointmentDesk, REASON } from './support/appointment-desk';
import { type Account, SchoolHarness } from './support/school-harness';

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;
const APPOINTMENTS = '/api/appointments';
const PRIVATE_NOTE = 'Je préfère en parler de vive voix.';

describe('Appointments of the families (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let desk: AppointmentDesk;
  let direction: Account;
  let teacher: Account;
  let parent: Account;
  let child: Student;

  beforeAll(async () => {
    harness = await SchoolHarness.start('appointment-booking');
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    direction = await harness.account(school, SCHOOL_ADMIN, person('Nadia', 'Zribi'));
    teacher = await harness.account(school, TEACHER, person('Amel', 'Trabelsi'));
    parent = await harness.account(school, PARENT, person('Sami', 'Gharbi'));
    child = await harness.addPupil(school, null, person('Lina', 'Gharbi'));
    await harness.linkParent(parent, child);
    desk = await AppointmentDesk.open(harness, direction);
  });

  const person = (firstName: string, lastName: string) => ({ firstName, lastName });

  const otherParent = () => harness.account(school, PARENT, person('Rim', 'Mejri'));

  const mine = async (reader: Account) =>
    (await harness.as(reader).get(`${APPOINTMENTS}/mine`).expect(200)).body;

  const listFor = async (reader: Account, period = 'upcoming') =>
    (await harness.as(reader).get(`${APPOINTMENTS}?period=${period}`).expect(200)).body;

  const idsFor = async (reader: Account, period?: string): Promise<string[]> =>
    (await listFor(reader, period)).items.map(({ id }: { id: string }) => id);

  describe('booking', () => {
    it('says with whom, about which child and why', async () => {
      const slot = await desk.slotOf(teacher);

      const { status, body } = await desk.book(parent, slot, { studentId: child.id });

      expect(status).toBe(201);
      expect(body).toMatchObject({
        status: 'REQUESTED',
        typeName: REASON,
        studentName: 'Lina Gharbi',
        slot: { id: slot, staffName: 'Amel Trabelsi', staffRole: TEACHER },
      });
      expect(await mine(parent)).toEqual([body]);
    });

    it('is about a child of their own', async () => {
      const slot = await desk.slotOf(teacher);
      const classmate = await harness.addPupil(school, null);

      const { status, body } = await desk.book(parent, slot, { studentId: classmate.id });

      expect(status).toBe(403);
      expect(body.code).toBe('NOT_YOUR_CHILD');
      expect(await desk.freeSlots(parent)).toEqual([slot]);
    });

    it('takes a reason that the school offers', async () => {
      const slot = await desk.slotOf(teacher);
      const elsewhere = await AppointmentDesk.open(
        harness,
        await harness.account(await harness.openSchool(), SCHOOL_ADMIN),
      );
      const { id: retired } = await harness.prisma.appointmentType.create({
        data: { id: createId(), tenantId: school.id, name: 'Ancien motif', active: false },
      });

      for (const typeId of [elsewhere.typeId, retired, 'nothing']) {
        const { status, body } = await desk.book(parent, slot, { typeId });
        expect(status).toBe(404);
        expect(body.code).toBe('APPOINTMENT_TYPE_NOT_FOUND');
      }
    });

    it('is refused for a slot of another school, or whose time has passed', async () => {
      const stranger = await harness.account(await harness.openSchool(), TEACHER);
      const elsewhere = await desk.book(parent, await desk.slotOf(stranger));
      const slot = await desk.slotOf(teacher);
      await desk.letPass(slot);
      const tooLate = await desk.book(parent, slot);

      expect([elsewhere.status, elsewhere.body.code]).toEqual([409, 'SLOT_NOT_AVAILABLE']);
      expect([tooLate.status, tooLate.body.code]).toEqual([409, 'SLOT_IN_PAST']);
    });

    it('gives the slot to one of two families who press at the same moment', async () => {
      const slot = await desk.slotOf(teacher);
      const rival = await otherParent();

      const answers = await Promise.all([desk.book(parent, slot), desk.book(rival, slot)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(answers.find(({ status }) => status === 409)?.body.code).toBe('SLOT_NOT_AVAILABLE');
      expect((await listFor(teacher)).total).toBe(1);
    });
  });

  describe('cancelling', () => {
    it('gives the slot to the next family, and keeps a trace of the first one', async () => {
      const slot = await desk.slotOf(teacher);
      const first = await desk.booked(parent, slot, { studentId: child.id, note: PRIVATE_NOTE });
      expect((await desk.setStatus(direction, first, 'CANCELLED')).status).toBe(200);
      expect(await desk.freeSlots(parent)).toEqual([slot]);
      const next = await otherParent();

      const { status, body } = await desk.book(next, slot);

      expect(status).toBe(201);
      expect(body).toMatchObject({ status: 'REQUESTED', studentName: null, note: null });
      expect(await idsFor(teacher)).toEqual([body.id]);
      // What is left of the first one is not in the way of the second any more.
      expect((await desk.setStatus(teacher, first, 'CONFIRMED')).status).toBe(404);
      const traces = await harness.traces(school, 'appointment.');
      expect(traces.map(({ action, userId }) => [action, userId])).toEqual([
        ['appointment.requested', parent.user.id],
        ['appointment.cancelled', direction.user.id],
        ['appointment.requested', next.user.id],
      ]);
      expect(traces[1]!.metadata).toMatchObject({
        appointmentId: first,
        slotId: slot,
        parentUserId: parent.user.id,
        studentId: child.id,
        from: 'REQUESTED',
      });
      expect(JSON.stringify(traces)).not.toContain(PRIVATE_NOTE);
    });

    it('is up to the family too, until the time comes', async () => {
      const slot = await desk.slotOf(teacher);
      const appointment = await desk.booked(parent, slot);
      const late = await desk.booked(parent, await desk.slotOf(teacher, ['10:00', '10:20']));
      const [{ slotId: lateSlot }] = (await mine(parent)).filter(
        ({ id }: { id: string }) => id === late,
      );
      await desk.letPass(lateSlot);

      const cancelled = await desk.cancelOwn(parent, appointment);
      const tooLate = await desk.cancelOwn(parent, late);

      expect(cancelled.status).toBe(200);
      expect(cancelled.body.status).toBe('CANCELLED');
      expect(await desk.freeSlots(parent)).toEqual([slot]);
      expect([tooLate.status, tooLate.body.code]).toEqual([409, 'APPOINTMENT_PAST']);
    });

    it('is not up to another family', async () => {
      const appointment = await desk.booked(parent, await desk.slotOf(teacher));

      const { status, body } = await desk.cancelOwn(await otherParent(), appointment);

      expect(status).toBe(404);
      expect(body.code).toBe('APPOINTMENT_NOT_FOUND');
    });

    it('done twice, changes nothing more', async () => {
      const appointment = await desk.booked(parent, await desk.slotOf(teacher));
      await desk.setStatus(teacher, appointment, 'CANCELLED');

      expect((await desk.setStatus(teacher, appointment, 'CANCELLED')).status).toBe(200);
      expect((await desk.cancelOwn(parent, appointment)).status).toBe(200);
      expect(await harness.traces(school, 'appointment.cancelled')).toHaveLength(1);
    });
  });

  it.each([
    ['CANCELLED', 'CONFIRMED'],
    ['COMPLETED', 'CANCELLED'],
    ['NO_SHOW', 'COMPLETED'],
    ['CONFIRMED', 'REQUESTED'],
  ])('never goes from %s to %s', async (from, to) => {
    const appointment = await desk.booked(parent, await desk.slotOf(teacher));
    expect((await desk.setStatus(teacher, appointment, from)).status).toBe(200);

    const { status, body } = await desk.setStatus(teacher, appointment, to);

    expect(status).toBe(409);
    expect(body.code).toBe('APPOINTMENT_CLOSED');
    expect(await mine(parent)).toMatchObject([{ status: from }]);
  });

  describe('the agenda of the team', () => {
    it("is their own for a teacher, and everybody's for the direction", async () => {
      const withTeacher = await desk.booked(parent, await desk.slotOf(teacher, ['10:00', '10:20']));
      const withDirection = await desk.booked(parent, await desk.slotOf(direction));

      expect(await idsFor(teacher)).toEqual([withTeacher]);
      expect(await idsFor(direction)).toEqual([withDirection, withTeacher]);
      expect((await desk.setStatus(teacher, withDirection, 'CANCELLED')).status).toBe(404);
      expect(await mine(parent)).toMatchObject([{ status: 'REQUESTED' }, { status: 'REQUESTED' }]);
    });

    it('says who asked, about which child and why, without any address', async () => {
      await desk.booked(parent, await desk.slotOf(teacher), { studentId: child.id });

      const list = await listFor(teacher);

      expect(list.items[0]).toMatchObject({
        parentName: 'Sami Gharbi',
        studentName: 'Lina Gharbi',
        typeName: REASON,
        slot: { staffName: 'Amel Trabelsi' },
      });
      expect(JSON.stringify(list)).not.toContain('@');
    });

    it('shows what a family wrote to whom it wrote to, and to the direction', async () => {
      await desk.booked(parent, await desk.slotOf(teacher), { note: PRIVATE_NOTE });
      const office = await harness.account(school, STAFF);

      const notes = await Promise.all(
        [teacher, direction, office].map(async (reader) => (await listFor(reader)).items[0].note),
      );

      expect(notes).toEqual([PRIVATE_NOTE, PRIVATE_NOTE, null]);
    });

    it('comes in pages, the next one first and the past apart', async () => {
      const last = await desk.booked(parent, await desk.slotOf(teacher, ['11:00', '11:20']));
      const next = await desk.booked(parent, await desk.slotOf(teacher, ['09:00', '09:20']));
      const goneSlot = await desk.slotOf(teacher, ['08:00', '08:20']);
      const gone = await desk.booked(parent, goneSlot);
      await desk.letPass(goneSlot);

      expect(await idsFor(teacher)).toEqual([next, last]);
      expect(await idsFor(teacher, 'past')).toEqual([gone]);
      const { body } = await harness
        .as(teacher)
        .get(`${APPOINTMENTS}?period=upcoming&page=2&pageSize=1`)
        .expect(200);
      expect(body).toMatchObject({ items: [{ id: last }], total: 2, page: 2, pageSize: 1 });
      expect((await mine(parent)).map(({ id }: { id: string }) => id)).toEqual([next, last, gone]);
    });

    it('is closed to the other schools', async () => {
      const appointment = await desk.booked(parent, await desk.slotOf(teacher));
      const stranger = await harness.account(await harness.openSchool(), SCHOOL_ADMIN);

      expect((await listFor(stranger)).items).toEqual([]);
      expect((await desk.setStatus(stranger, appointment, 'CONFIRMED')).status).toBe(404);
    });
  });
});
