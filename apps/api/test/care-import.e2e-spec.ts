/**
 * The diets and the bus places read from a file. What was removed comes back, as
 * new, and a column left out of the file leaves what the school already wrote.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

describe('Importing diets and bus places (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  const importFile = async (entity: string, ...lines: string[]): Promise<number> => {
    const { status, body } = await school.staff
      .upload(`/imports/${entity}?dryRun=false`, Buffer.from(lines.join('\n')), 'liste.csv')
      .timeout(20_000);
    expect(status, JSON.stringify(body)).toBe(201);
    return body.imported as number;
  };
  const diets = async () => (await school.staff.get('/meal-plans').expect(200)).body.items;
  const seats = async () =>
    (await school.staff.get('/transport-assignments').expect(200)).body.items;

  beforeAll(async () => {
    harness = await AccountsHarness.start('care-import');
    school = await openCareSchool(harness);
  });

  afterAll(async () => {
    await closeCareSchools(harness);
  });

  it('brings a removed diet back, without what it used to say', async () => {
    const { staff, child } = school;
    const { body: old } = await staff
      .post('/meal-plans', {
        studentId: child.id,
        regime: 'VEGETARIAN',
        allergies: 'Œufs',
        notes: 'Ancienne note',
      })
      .expect(201);
    await staff.delete(`/meal-plans/${old.id}`).expect(204);

    expect(await importFile('meal-plans', 'Élève,Régime', 'Élyès Zouari,HALAL')).toBe(1);

    expect(await diets()).toMatchObject([
      { studentId: child.id, regime: 'HALAL', allergies: null, active: true, notes: null },
    ]);
  });

  it('keeps the allergies and the state a file says nothing about', async () => {
    const [diet] = await diets();
    await school.staff
      .patch(`/meal-plans/${diet.id}`, { allergies: 'Arachides', active: false })
      .expect(200);

    await importFile('meal-plans', 'Élève,Régime', 'Élyès Zouari,STANDARD');

    expect(await diets()).toMatchObject([
      { regime: 'STANDARD', allergies: 'Arachides', active: false },
    ]);
  });

  it('empties the allergies when the file has the column, empty', async () => {
    await importFile('meal-plans', 'Élève,Régime,Allergies,Actif', 'Élyès Zouari,STANDARD,,oui');

    expect(await diets()).toMatchObject([{ allergies: null, active: true }]);
  });

  it('gives a removed bus place back, and counts nobody twice', async () => {
    const { staff, child } = school;
    const { body: line } = await staff
      .post('/bus-routes', { name: 'Ligne 1', departureTime: '07:15' })
      .expect(201);
    const file = ['Élève,Ligne', 'Élyès Zouari,Ligne 1'];
    expect(await importFile('transport-assignments', ...file)).toBe(1);
    const [seat] = await seats();
    await staff.delete(`/transport-assignments/${seat.id}`).expect(204);
    expect(await seats()).toEqual([]);

    expect(await importFile('transport-assignments', ...file)).toBe(1);

    expect(await seats()).toMatchObject([{ studentId: child.id, routeId: line.id, stopId: null }]);
    expect(await importFile('transport-assignments', ...file)).toBe(0);
  });

  it('finds a pupil whose first name is in two words, however it is typed', async () => {
    const { staff, tenantId, classId } = school;
    await harness.prisma.student.update({
      where: { id: school.classmate.id },
      data: { firstName: 'Mohamed Ali', lastName: 'Ben Salah', tenantId, classId },
    });

    await importFile('meal-plans', 'Élève,Régime', 'mohamed ali  ben salah,NO_PORK');

    const { body } = await staff.get(`/meal-plans?studentId=${school.classmate.id}`).expect(200);
    expect(body.items).toMatchObject([{ regime: 'NO_PORK' }]);
  });

  it('names the pupil it does not find, and writes nothing', async () => {
    const { body } = await school.staff
      .upload(
        '/imports/meal-plans?dryRun=false',
        Buffer.from('Élève,Régime\nÉlyès Zouari,OTHER\nInconnue Personne,HALAL'),
        'liste.csv',
      )
      .expect(400);

    expect(body).toMatchObject({
      code: 'IMPORT_FAILED',
      message: expect.stringContaining('Inconnue Personne'),
    });
    expect((await diets()).map((diet: { regime: string }) => diet.regime)).not.toContain('OTHER');
  });
});
