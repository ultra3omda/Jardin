/**
 * A class renamed, a bus that leaves earlier, an allergen taken off a dish: the
 * school can find out who changed it, and what it was before.
 */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

/** Something that can be corrected, with a correction and what is kept of it. */
interface Correctable {
  action: string;
  pathOf: (id: string) => string;
  add: () => Promise<string>;
  change: object;
  values: Record<string, { from: unknown; to: unknown }>;
  /** Changed too, but only its name is kept. */
  hidden?: string[];
}

describe('What is corrected at a school (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('correction-traces');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(async () => {
    await harness.stop();
  });

  const added = async (path: string, body: object): Promise<string> =>
    (await harness.as(director).post(path).send(body).expect(201)).body.id;

  const addClass = () =>
    added('/api/classes', { name: 'CP-A', level: 'CP', schoolYear: '2026-2027' });
  const addLine = () =>
    added('/api/bus-routes', {
      name: 'Ligne Nord',
      departureTime: '07:15',
      driverPhone: '20 000 000',
      stops: [{ name: 'Ariana Centre', order: 0 }],
    });

  const kinds: [string, Correctable][] = [
    [
      'a class',
      {
        action: 'class.updated',
        pathOf: (id) => `/api/classes/${id}`,
        add: addClass,
        change: { name: 'CP Lilas', level: 'CP' },
        values: { name: { from: 'CP-A', to: 'CP Lilas' } },
      },
    ],
    [
      'a lesson',
      {
        action: 'lesson.updated',
        pathOf: (id) => `/api/classes/timeslots/${id}`,
        add: async () =>
          added(`/api/classes/${await addClass()}/timeslots`, {
            subject: 'Français',
            dayOfWeek: 1,
            periodStart: '08:00',
            periodEnd: '09:00',
          }),
        change: { dayOfWeek: 2, room: 'Salle 12', subject: 'Français' },
        values: { dayOfWeek: { from: 1, to: 2 }, room: { from: null, to: 'Salle 12' } },
      },
    ],
    [
      'a dish',
      {
        action: 'dish.updated',
        pathOf: (id) => `/api/canteen/dishes/${id}`,
        add: () =>
          added('/api/canteen/dishes', { name: 'Gâteau', allergens: ['gluten', 'arachides'] }),
        change: { name: 'Gâteau', allergens: ['gluten'] },
        values: { allergens: { from: '["gluten","arachides"]', to: '["gluten"]' } },
      },
    ],
    [
      'a menu of the canteen',
      {
        action: 'canteen_menu.updated',
        pathOf: (id) => `/api/canteen-menus/${id}`,
        add: () => added('/api/canteen-menus', { date: '2027-03-01', main: 'Couscous' }),
        change: { main: 'Poisson grillé' },
        values: { main: { from: 'Couscous', to: 'Poisson grillé' } },
      },
    ],
    [
      'a bus line',
      {
        action: 'bus_route.updated',
        pathOf: (id) => `/api/bus-routes/${id}`,
        add: addLine,
        change: { departureTime: '07:00', driverPhone: '20 000 001', name: 'Ligne Nord' },
        values: { departureTime: { from: '07:15', to: '07:00' } },
        hidden: ['driverPhone'],
      },
    ],
    [
      'the seat of a pupil in the bus',
      {
        action: 'transport_assignment.updated',
        pathOf: (id) => `/api/transport-assignments/${id}`,
        add: async () => {
          const pupil = await harness.addPupil(school, await harness.addClass(school));
          return added('/api/transport-assignments', {
            studentId: pupil.id,
            routeId: await addLine(),
            direction: 'MORNING',
          });
        },
        change: { direction: 'BOTH' },
        values: { direction: { from: 'MORNING', to: 'BOTH' } },
      },
    ],
  ];

  describe.each(kinds)('when it is %s', (_what, kind) => {
    const { action, pathOf, add, change, values, hidden = [] } = kind;

    it('leaves who did it, and what it was before', async () => {
      const id = await add();

      await harness.as(director).patch(pathOf(id)).send(change).expect(200);

      const [trace, ...others] = await harness.traces(school, action);
      expect(others).toEqual([]);
      expect(trace).toMatchObject({ userId: director.user.id, metadata: { values } });
      const { fields } = trace!.metadata as { fields: string[] };
      expect([...fields].sort()).toEqual([...Object.keys(values), ...hidden].sort());
      expect(Object.values(trace!.metadata as object)).toContain(id);
      expect(trace!.ip).toBeTruthy();
    });

    it('leaves nothing when it is saved as it was', async () => {
      const id = await add();
      await harness.as(director).patch(pathOf(id)).send(change).expect(200);

      await harness.as(director).patch(pathOf(id)).send(change).expect(200);

      expect(await harness.traces(school, action)).toHaveLength(1);
    });
  });

  it('starts with who opened the class, and who was put in charge of it', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);
    const classId = await addClass();
    await added(`/api/classes/${classId}/teachers`, {
      teacherUserId: teacher.user.id,
      subject: 'Français',
      isMainTeacher: true,
    });

    const traces = await harness.traces(school, 'class.');

    expect(traces.map(({ action, metadata }) => [action, metadata])).toEqual([
      ['class.created', { classId, name: 'CP-A', level: 'CP', schoolYear: '2026-2027' }],
      [
        'class.teacher_assigned',
        { classId, teacherUserId: teacher.user.id, subject: 'Français', isMainTeacher: true },
      ],
    ]);
  });
});
