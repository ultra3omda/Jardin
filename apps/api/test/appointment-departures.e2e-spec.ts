/**
 * Somebody who leaves the school keeps no appointment: whoever was to meet them
 * is told, and the time they had taken can be booked by another family.
 */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { FIXTURE_PASSWORD } from './support/accounts-harness';
import { AppointmentDesk, spokenAt } from './support/appointment-desk';
import { phoneToken, watchPhones } from './support/phone';
import { type Account, SchoolHarness } from './support/school-harness';

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;
const TWO_PM: [string, string] = ['14:00', '14:20'];
const THREE_PM: [string, string] = ['15:00', '15:20'];
/** Enough rounds for a race between two requests to show up. */
const RACE_ROUNDS = 8;

describe('The appointments of somebody who leaves (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let desk: AppointmentDesk;
  let direction: Account;
  let teacher: Account;
  let parent: Account;

  beforeAll(async () => {
    watchPhones();
    harness = await SchoolHarness.start('appointment-departures');
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllGlobals();
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    direction = await harness.account(school, SCHOOL_ADMIN);
    teacher = await harness.account(school, TEACHER, person('Amel', 'Trabelsi'));
    parent = await harness.account(school, PARENT, person('Sami', 'Gharbi'));
    desk = await AppointmentDesk.open(harness, direction);
  });

  const person = (firstName: string, lastName: string) => ({
    firstName,
    lastName,
    expoPushToken: phoneToken(),
  });

  const statusOf = async (id: string): Promise<string> =>
    (await harness.prisma.appointment.findUniqueOrThrow({ where: { id } })).status;

  const cancellationsToldTo = async ({ user }: Account, count: number): Promise<string[]> => {
    const read = () =>
      harness.prisma.notification.findMany({
        where: { userId: user.id, title: 'Rendez-vous annulé' },
        orderBy: { body: 'asc' },
      });
    const told = await harness.accounts.eventually(read, ({ length }) => length >= count);
    expect(told).toHaveLength(count);
    return told.map(({ body }) => body);
  };

  const smsAbout = (relatedId: string, count: number): Promise<Array<{ context: string | null }>> =>
    harness.accounts.eventually(
      () => harness.prisma.smsLog.findMany({ where: { relatedId, context: 'appointment_cancel' } }),
      ({ length }) => length >= count,
    );

  it.each([
    ['teachers', TEACHER],
    ['staff', STAFF],
  ])('are cancelled when the school closes an account of the %s', async (list, role) => {
    const leaving = await harness.account(school, role, person('Karim', 'Ayari'));
    const asked = await desk.booked(parent, await desk.slotOf(leaving, TWO_PM));
    const confirmed = await desk.booked(parent, await desk.slotOf(leaving, THREE_PM));
    await desk.setStatus(direction, confirmed, 'CONFIRMED');
    const withSomebodyElse = await desk.booked(parent, await desk.slotOf(teacher, TWO_PM));

    await harness.as(direction).delete(`/api/users/${list}/${leaving.user.id}`).expect(204);

    expect(await Promise.all([asked, confirmed, withSomebodyElse].map(statusOf))).toEqual([
      'CANCELLED',
      'CANCELLED',
      'REQUESTED',
    ]);
    const told = await cancellationsToldTo(parent, 2);
    expect(told.join(' ')).toContain('Karim Ayari');
    expect(told.join(' ')).toContain(spokenAt('14:00'));
    expect(told.join(' ')).toContain(spokenAt('15:00'));
    // The family may be on its way.
    expect(await smsAbout(confirmed, 1)).toHaveLength(1);
    const traces = await harness.traces(school, 'appointment.cancelled');
    expect(traces.map(({ userId, metadata }) => ({ userId, metadata }))).toEqual(
      [asked, confirmed].map((appointmentId) => ({
        userId: direction.user.id,
        metadata: expect.objectContaining({ appointmentId, staffUserId: leaving.user.id }),
      })),
    );
  });

  it('leave the past as it was', async () => {
    const slot = await desk.slotOf(teacher, TWO_PM);
    const over = await desk.booked(parent, slot);
    await desk.setStatus(teacher, over, 'CONFIRMED');
    await desk.letPass(slot);

    await harness.as(direction).delete(`/api/users/teachers/${teacher.user.id}`).expect(204);

    expect(await statusOf(over)).toBe('CONFIRMED');
    await cancellationsToldTo(parent, 0);
  });

  it('are not brought back with the account', async () => {
    const slot = await desk.slotOf(teacher, TWO_PM);
    const appointment = await desk.booked(parent, slot);
    const account = `/api/users/teachers/${teacher.user.id}`;

    await harness.as(direction).patch(account).send({ isActive: false }).expect(200);
    await harness.as(direction).patch(account).send({ isActive: true }).expect(200);

    expect(await statusOf(appointment)).toBe('CANCELLED');
    expect(await desk.freeSlots(parent)).toEqual([slot]);
  });

  it('give their time to another family when a parent leaves', async () => {
    const slot = await desk.slotOf(teacher, TWO_PM);
    const appointment = await desk.booked(parent, slot);

    await harness.as(direction).delete(`/api/users/parents/${parent.user.id}`).expect(204);

    const [told] = await cancellationsToldTo(teacher, 1);
    expect(told).toContain('Sami Gharbi');
    // Whoever left is not written to any more.
    await cancellationsToldTo(parent, 0);
    expect(await smsAbout(appointment, 0)).toHaveLength(0);
    // The app that is still open does not take it back.
    expect((await desk.book(parent, slot)).status).toBe(409);
    const other = await harness.account(school, PARENT);
    await desk.booked(other, slot);
  });

  it('are cancelled too when people close their own account', async () => {
    const slot = await desk.slotOf(teacher, TWO_PM);
    const appointment = await desk.booked(parent, slot);

    await harness
      .as(parent)
      .post('/api/users/me/delete')
      .send({ currentPassword: FIXTURE_PASSWORD })
      .expect(204);

    expect(await statusOf(appointment)).toBe('CANCELLED');
    await cancellationsToldTo(teacher, 1);
    const [trace] = await harness.traces(school, 'appointment.cancelled');
    expect(trace).toMatchObject({ userId: parent.user.id });
  });

  it('are not booked while the account is being closed', async () => {
    const left: string[] = [];
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      const leaving = await harness.account(school, TEACHER);
      const slot = await desk.slotOf(leaving, TWO_PM);
      const [booking] = await Promise.all([
        desk.book(parent, slot),
        harness.as(direction).delete(`/api/users/teachers/${leaving.user.id}`).expect(204),
      ]);
      if (booking.status === 201) left.push(await statusOf(booking.body.id));
      else expect(booking.body).toMatchObject({ code: 'SLOT_NOT_AVAILABLE' });
    }
    expect(left.filter((status) => status !== 'CANCELLED')).toEqual([]);
  }, 30_000);

  it('stay when the account cannot be closed', async () => {
    const appointment = await desk.booked(parent, await desk.slotOf(direction, TWO_PM));

    await harness
      .as(direction)
      .post('/api/users/me/delete')
      .send({ currentPassword: FIXTURE_PASSWORD })
      .expect(409);

    expect(await statusOf(appointment)).toBe('REQUESTED');
    await cancellationsToldTo(parent, 0);
  });
});
