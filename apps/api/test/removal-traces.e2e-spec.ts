/**
 * An announcement, a class, a bus line that is no longer there: the school can
 * find out who removed it, and what it was.
 */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { AppointmentDesk, at } from './support/appointment-desk';
import { type Account, SchoolHarness } from './support/school-harness';

// As on the server: a request has no transaction of its own to undo its changes.
vi.hoisted(() => vi.stubEnv('RLS_SESSION_ENABLED', 'false'));

/** Something that can be removed: how it is put there, and how it is found again. */
interface Removable {
  action: string;
  pathOf: (id: string) => string;
  /** What is kept of it, besides its id. */
  facts: () => Record<string, unknown>;
  add: () => Promise<string>;
  isThere: (id: string) => Promise<boolean>;
}

describe('What is removed at a school (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let teacher: Account;
  let desk: AppointmentDesk;

  beforeAll(async () => {
    harness = await SchoolHarness.start('removal-traces');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    teacher = await harness.account(school, UserRole.TEACHER);
    desk = await AppointmentDesk.open(harness, director);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    vi.unstubAllEnvs();
    await harness.stop();
  });

  const added = async (by: Account, path: string, body: object): Promise<string> =>
    (await harness.as(by).post(path).send(body).expect(201)).body.id;

  const isListed = async (path: string, id: string): Promise<boolean> => {
    const { body } = await harness.as(director).get(path).expect(200);
    const items: { id: string }[] = body.items ?? body;
    return items.some((item) => item.id === id);
  };

  const announcement: Removable = {
    action: 'announcement.deleted',
    pathOf: (id) => `/api/announcements/${id}`,
    facts: () => ({ title: 'Sortie au musée', authorId: teacher.user.id }),
    add: () =>
      added(teacher, '/api/announcements', { title: 'Sortie au musée', body: 'Départ à 8 h.' }),
    isThere: (id) => isListed('/api/announcements', id),
  };

  const event: Removable = {
    action: 'calendar_event.deleted',
    pathOf: (id) => `/api/calendar/${id}`,
    facts: () => ({ title: "Fête de l'école", startDate: '2027-06-25', endDate: '2027-06-26' }),
    add: () =>
      added(director, '/api/calendar', {
        title: "Fête de l'école",
        type: 'EVENT',
        startDate: '2027-06-25',
        endDate: '2027-06-26',
      }),
    isThere: (id) => isListed('/api/calendar?schoolYear=2026-2027', id),
  };

  const slot: Removable = {
    action: 'appointment_slot.deleted',
    pathOf: (id) => `/api/appointments/slots/${id}`,
    facts: () => ({
      staffUserId: teacher.user.id,
      startsAt: new Date(at('09:00')).toISOString(),
    }),
    add: () => desk.slotOf(teacher),
    isThere: (id) => isListed('/api/appointments/slots', id),
  };

  const classRoom: Removable = {
    action: 'class.deleted',
    pathOf: (id) => `/api/classes/${id}`,
    facts: () => ({ name: 'CP-A', level: 'CP', schoolYear: '2026-2027' }),
    add: () =>
      added(director, '/api/classes', { name: 'CP-A', level: 'CP', schoolYear: '2026-2027' }),
    isThere: (id) => isListed('/api/classes', id),
  };

  /** The class of the teacher, whose lessons and teachers are read with it. */
  let classId: string;
  const isInClass = async (list: 'teachers' | 'timeSlots', id: string): Promise<boolean> => {
    const { body } = await harness.as(director).get(`/api/classes/${classId}`).expect(200);
    return body[list].some((item: { id: string }) => item.id === id);
  };

  const teacherOfAClass: Removable = {
    action: 'class.teacher_removed',
    pathOf: (id) => `/api/classes/teachers/${id}`,
    facts: () => ({ classId, teacherUserId: teacher.user.id, subject: 'Français' }),
    add: async () => {
      classId = await classRoom.add();
      const assignment = { teacherUserId: teacher.user.id, subject: 'Français' };
      return added(director, `/api/classes/${classId}/teachers`, assignment);
    },
    isThere: (id) => isInClass('teachers', id),
  };

  const LESSON = {
    subject: 'Français',
    dayOfWeek: 1,
    periodStart: '08:00',
    periodEnd: '09:00',
    room: 'Salle 12',
  };
  const lesson: Removable = {
    action: 'lesson.deleted',
    pathOf: (id) => `/api/classes/timeslots/${id}`,
    facts: () => ({ ...LESSON, classId, teacherUserId: teacher.user.id }),
    add: async () => {
      classId = await classRoom.add();
      const body = { ...LESSON, teacherUserId: teacher.user.id };
      return added(director, `/api/classes/${classId}/timeslots`, body);
    },
    isThere: (id) => isInClass('timeSlots', id),
  };

  const dish: Removable = {
    action: 'dish.deleted',
    pathOf: (id) => `/api/canteen/dishes/${id}`,
    facts: () => ({ name: 'Couscous au poulet', allergens: ['gluten'] }),
    add: () =>
      added(director, '/api/canteen/dishes', {
        name: 'Couscous au poulet',
        allergens: ['gluten'],
      }),
    isThere: (id) => isListed('/api/canteen/dishes', id),
  };

  const menu: Removable = {
    action: 'canteen_menu.deleted',
    pathOf: (id) => `/api/canteen-menus/${id}`,
    facts: () => ({ date: '2027-03-01', starter: 'Salade', dishes: ['Couscous au poulet'] }),
    add: async () => {
      const dishIds = [await dish.add()];
      const body = { date: '2027-03-01', starter: 'Salade', dishIds };
      return added(director, '/api/canteen-menus', body);
    },
    isThere: (id) => isListed('/api/canteen-menus', id),
  };

  /** A line where a pupil gets on at its only stop. */
  let ride: { lineId: string; stopId: string; studentId: string };
  const openLine = async (): Promise<string> => {
    const { body: line } = await harness
      .as(director)
      .post('/api/bus-routes')
      .send({
        name: 'Ligne Nord',
        departureTime: '07:15',
        stops: [{ name: 'Ariana Centre', order: 0 }],
      })
      .expect(201);
    const pupil = await harness.addPupil(school, await harness.addClass(school));
    ride = { lineId: line.id, stopId: line.stops[0].id, studentId: pupil.id };
    return added(director, '/api/transport-assignments', {
      studentId: pupil.id,
      routeId: ride.lineId,
      stopId: ride.stopId,
      direction: 'MORNING',
    });
  };

  const line: Removable = {
    action: 'bus_route.deleted',
    pathOf: (id) => `/api/bus-routes/${id}`,
    facts: () => ({ name: 'Ligne Nord', studentIds: [ride.studentId] }),
    add: async () => {
      await openLine();
      return ride.lineId;
    },
    isThere: (id) => isListed('/api/bus-routes', id),
  };

  const stop: Removable = {
    action: 'bus_stop.deleted',
    pathOf: (id) => `/api/bus-routes/${ride.lineId}/stops/${id}`,
    facts: () => ({ route: 'Ligne Nord', name: 'Ariana Centre', studentIds: [ride.studentId] }),
    add: async () => {
      await openLine();
      return ride.stopId;
    },
    isThere: async (id) => {
      const { body } = await harness.as(director).get(`/api/bus-routes/${ride.lineId}`).expect(200);
      return body.stops.some((item: { id: string }) => item.id === id);
    },
  };

  const seat: Removable = {
    action: 'transport_assignment.deleted',
    pathOf: (id) => `/api/transport-assignments/${id}`,
    facts: () => ({
      studentId: ride.studentId,
      route: 'Ligne Nord',
      stop: 'Ariana Centre',
      direction: 'MORNING',
    }),
    add: openLine,
    isThere: (id) => isListed('/api/transport-assignments', id),
  };

  describe.each([
    ['an announcement', announcement],
    ['an event of the calendar', event],
    ['a free slot', slot],
    ['a class', classRoom],
    ['the teacher of a class', teacherOfAClass],
    ['a lesson', lesson],
    ['a dish', dish],
    ['a menu of the canteen', menu],
    ['a bus line', line],
    ['a bus stop', stop],
    ['the seat of a pupil in the bus', seat],
  ])('when it is %s', (_what, { action, pathOf, facts, add, isThere }) => {
    it('leaves who did it, and what it was', async () => {
      const id = await add();

      const { status } = await harness.as(director).delete(pathOf(id));

      expect(status).toBeLessThan(300);
      expect(await isThere(id)).toBe(false);
      const [trace, ...others] = await harness.traces(school, action);
      expect(others).toEqual([]);
      expect(trace).toMatchObject({ userId: director.user.id, metadata: facts() });
      expect(Object.values(trace!.metadata as object)).toContain(id);
      expect(trace!.ip).toBeTruthy();
    });

    it('stays where it is when its trace cannot be kept', async () => {
      const id = await add();
      const journal = harness.accounts.moduleRef.get(AuditTrailService);
      vi.spyOn(journal, 'record').mockRejectedValue(new Error('the journal is down'));

      await harness.as(director).delete(pathOf(id)).expect(500);

      expect(await isThere(id)).toBe(true);
    });
  });

  it('leaves nothing when it was refused', async () => {
    const id = await announcement.add();
    const colleague = await harness.account(school, UserRole.TEACHER);

    await harness.as(colleague).delete(announcement.pathOf(id)).expect(403);

    expect(await harness.traces(school, announcement.action)).toEqual([]);
  });
});
