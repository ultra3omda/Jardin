/**
 * The registers of the school (visitors, incidents, drills, menus) are given
 * page by page with their total, and searched whatever the accents.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

const at = (day: number): string => `2027-01-${String(day).padStart(2, '0')}T08:30:00.000Z`;

const VISITORS = [
  { visitorName: 'Hélène Martin', reason: 'Réunion', checkInAt: at(4), badgeNumber: 'B12' },
  { visitorName: 'Sami Gharbi', reason: 'Livraison', checkInAt: at(6) },
  { visitorName: 'Rania Mejri', checkInAt: at(5) },
];
const INCIDENTS = [
  { type: 'THEFT', location: 'Préau', description: 'Vélo volé', occurredAt: at(4) },
  { type: 'OTHER', location: 'Entrée', description: 'Portail resté ouvert', occurredAt: at(6) },
  { type: 'FIRE', description: 'Fumée en cuisine', occurredAt: at(5) },
];
const DRILLS = [
  { type: 'FIRE', conductedAt: at(4) },
  { type: 'LOCKDOWN', conductedAt: at(6) },
  { type: 'EARTHQUAKE', conductedAt: at(5) },
];
const MENUS = [
  { date: '2027-01-04', main: 'Couscous' },
  { date: '2027-01-06', main: 'Riz' },
  { date: '2027-01-05', main: 'Pâtes' },
];

describe('Registers of the school (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-registers');
    school = await openCareSchool(harness);
    const registers = [
      ['/visitor-logs', VISITORS],
      ['/security-incidents', INCIDENTS],
      ['/safety-drills', DRILLS],
      ['/canteen-menus', MENUS],
    ] as const;
    for (const [path, entries] of registers) {
      for (const entry of entries) await school.staff.post(path, entry).expect(201);
    }
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  const listed = async <T>(path: string, field: string): Promise<T[]> => {
    const { body } = await school.staff.get(path).expect(200);
    return body.items.map((item: Record<string, T>) => item[field]);
  };

  it.each([
    ['/visitor-logs', 'visitorName', ['Sami Gharbi', 'Rania Mejri', 'Hélène Martin']],
    ['/security-incidents', 'type', ['OTHER', 'FIRE', 'THEFT']],
    ['/safety-drills', 'type', ['LOCKDOWN', 'EARTHQUAKE', 'FIRE']],
    ['/canteen-menus', 'main', ['Riz', 'Pâtes', 'Couscous']],
  ])('%s goes from the newest to the oldest, page by page', async (path, field, expected) => {
    const first = await school.staff.get(`${path}?page=1&pageSize=2`).expect(200);

    expect(first.body).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(await listed(path, field)).toEqual(expected);
    expect(await listed(`${path}?page=1&pageSize=2`, field)).toEqual(expected.slice(0, 2));
    expect(await listed(`${path}?page=2&pageSize=2`, field)).toEqual(expected.slice(2));
    await school.staff.get(`${path}?page=0`).expect(400);
    await school.staff.get(`${path}?pageSize=101`).expect(400);
  });

  it.each([
    ['helene', ['Hélène Martin']],
    ['LIVRAISON', ['Sami Gharbi']],
    ['b12', ['Hélène Martin']],
    ['ni', ['Rania Mejri', 'Hélène Martin']],
    ['personne', []],
  ])('finds the visitors who match "%s"', async (typed, expected) => {
    expect(await listed(`/visitor-logs?search=${typed}`, 'visitorName')).toEqual(expected);
  });

  it('gives the total and the page of a search', async () => {
    const { body } = await school.staff
      .get('/visitor-logs?search=ni&page=2&pageSize=1')
      .expect(200);

    expect(body).toMatchObject({ total: 2, page: 2, pageSize: 1 });
    expect(body.items).toHaveLength(1);
  });

  it('searches the incidents within a status', async () => {
    const path = '/security-incidents';
    const { body } = await school.staff.get(`${path}?search=velo`).expect(200);
    expect(body.items).toHaveLength(1);
    await school.staff.post(`${path}/${body.items[0].id}/resolve`, {}).expect(201);

    expect(await listed(`${path}?search=velo%20preau&status=RESOLVED`, 'type')).toEqual(['THEFT']);
    expect(await listed(`${path}?search=velo&status=OPEN`, 'type')).toEqual([]);
    expect(await listed(`${path}?status=OPEN`, 'type')).toEqual(['OTHER', 'FIRE']);
  });

  it('gives the menus of a period', async () => {
    const path = '/canteen-menus?from=2027-01-05&to=2027-01-06';
    expect(await listed(path, 'main')).toEqual(['Riz', 'Pâtes']);
  });
});
