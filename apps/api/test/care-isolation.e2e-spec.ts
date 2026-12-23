/**
 * Two schools side by side: whatever the id a member of staff sends, they never
 * read, change or remove what belongs to the other school, nor write about its
 * pupils, lines and stops. (Meals and dishes: care-canteen-reservations.)
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

const NOW = '2027-01-08T09:00:00.000Z';

const NO_SUCH_LINE = {
  code: 'BUS_ROUTE_NOT_FOUND',
  message: "Cette ligne de bus n'existe pas ou a été supprimée.",
};
const NO_SUCH_STOP = {
  code: 'BUS_STOP_NOT_FOUND',
  message: "Cet arrêt n'existe pas sur cette ligne ou a été supprimé.",
};

describe('Care modules of two schools (e2e)', () => {
  let harness: AccountsHarness;
  let home: CareSchool;
  let other: CareSchool;
  /** A line of the home school, with one stop. */
  let line: { id: string; stops: Array<{ id: string }> };

  const openLine = async (school: CareSchool, name: string) => {
    const stops = [{ name: 'Lac 2', order: 0 }];
    const res = await school.staff
      .post('/bus-routes', { name, departureTime: '07:15', stops })
      .expect(201);
    return res.body;
  };

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-isolation');
    [home, other] = [await openCareSchool(harness), await openCareSchool(harness)];
    line = await openLine(home, 'Ligne 1');
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  /** What each module accepts: something of the home school, then a change. */
  const ENTRIES: Array<[path: string, content: () => object, change: object]> = [
    [
      '/health-records',
      () => ({ studentId: home.child.id, allergies: 'Arachide' }),
      { allergies: '' },
    ],
    [
      '/infirmary-visits',
      () => ({ studentId: home.child.id, visitedAt: NOW, reason: 'Chute' }),
      { outcome: 'EMERGENCY' },
    ],
    [
      '/vaccinations',
      () => ({ studentId: home.child.id, vaccineName: 'BCG', administeredAt: '2026-10-01' }),
      { vaccineName: 'ROR' },
    ],
    [
      '/meal-plans',
      () => ({ studentId: home.child.id, regime: 'VEGETARIAN', allergies: 'Arachide' }),
      { regime: 'STANDARD' },
    ],
    [
      '/transport-assignments',
      () => ({ studentId: home.child.id, routeId: line.id }),
      { direction: 'MORNING' },
    ],
    ['/bus-routes', () => ({ name: 'Ligne 2', departureTime: '07:30' }), { name: 'Ligne 9' }],
    ['/canteen-menus', () => ({ date: '2027-01-08', main: 'Couscous' }), { main: 'Riz' }],
    [
      '/security-incidents',
      () => ({ type: 'THEFT', occurredAt: NOW, description: 'Vélo volé' }),
      { description: 'Rien' },
    ],
    ['/visitor-logs', () => ({ visitorName: 'Sami', checkInAt: NOW }), { visitorName: 'Autre' }],
    ['/safety-drills', () => ({ type: 'FIRE', conductedAt: NOW }), { type: 'OTHER' }],
  ];

  it.each(ENTRIES)(
    '%s keeps an entry out of reach of the other school',
    async (path, content, change) => {
      const { body: entry } = await home.staff.post(path, content()).expect(201);
      const url = `${path}/${entry.id}`;

      for (const caller of [other.staff, other.direction]) {
        await caller.get(url).expect(404);
        await caller.patch(url, change).expect(404);
        await caller.delete(url).expect(404);
        const { body } = await caller.get(path).expect(200);
        expect(body.items.map((item: { id: string }) => item.id)).not.toContain(entry.id);
      }

      const { body: kept } = await home.staff.get(url).expect(200);
      expect(kept).toEqual(entry);
    },
  );

  it.each(ENTRIES.slice(0, 5))('%s refuses a pupil of the other school', async (path, content) => {
    const { body: before } = await home.staff.get(path).expect(200);
    const { id: routeId } = await openLine(other, `Ligne ${path}`);

    const res = await other.staff.post(path, {
      ...content(),
      ...(path === '/transport-assignments' ? { routeId } : {}),
    });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('STUDENT_NOT_FOUND');
    const { body: after } = await home.staff.get(path).expect(200);
    expect(after).toEqual(before);
    const { body: own } = await other.staff.get(path).expect(200);
    expect(own.items).toEqual([]);
  });

  it('refuses the line and the stop of the other school for a pupil of its own', async () => {
    const own = await openLine(other, 'Ligne 4');
    const studentId = other.child.id;
    const foreignStop = line.stops[0]!.id;

    const onLine = await other.staff.post('/transport-assignments', {
      studentId,
      routeId: line.id,
    });
    const atStop = await other.staff.post('/transport-assignments', {
      studentId,
      routeId: own.id,
      stopId: foreignStop,
    });
    const { body: seat } = await other.staff
      .post('/transport-assignments', { studentId, routeId: own.id })
      .expect(201);
    const moved = await other.staff.patch(`/transport-assignments/${seat.id}`, {
      stopId: foreignStop,
    });

    expect([onLine.status, onLine.body]).toEqual([404, NO_SUCH_LINE]);
    expect([atStop.status, atStop.body]).toEqual([404, NO_SUCH_STOP]);
    expect([moved.status, moved.body]).toEqual([404, NO_SUCH_STOP]);
    const { body: kept } = await other.staff.get(`/transport-assignments/${seat.id}`).expect(200);
    expect(kept.stopId).toBeNull();
  });

  it('refuses to add or remove a stop on a line of the other school', async () => {
    const own = await openLine(other, 'Ligne 5');
    const { id: stopId } = line.stops[0]!;

    await other.staff
      .post(`/bus-routes/${line.id}/stops`, { name: 'Pirate', order: 1 })
      .expect(404);
    await other.staff.delete(`/bus-routes/${line.id}/stops/${stopId}`).expect(404);
    await other.staff.delete(`/bus-routes/${own.id}/stops/${stopId}`).expect(404);

    const { body: kept } = await home.staff.get(`/bus-routes/${line.id}`).expect(200);
    expect(kept.stops).toEqual(line.stops);
  });

  it('refuses to close an incident of the other school', async () => {
    const { body: incident } = await home.staff
      .post('/security-incidents', { type: 'OTHER', occurredAt: NOW, description: 'Portail' })
      .expect(201);

    await other.direction.post(`/security-incidents/${incident.id}/resolve`, {}).expect(404);

    const { body: kept } = await home.staff.get(`/security-incidents/${incident.id}`).expect(200);
    expect(kept.status).toBe('OPEN');
  });
});
