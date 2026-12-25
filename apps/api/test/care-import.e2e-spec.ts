/**
 * The diets and the bus places read from a file. What was removed comes back, as
 * new, and what the file does not say leaves what the school already wrote: an
 * allergy only goes away when somebody writes « aucune ».
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { closeCareSchools, openCareSchool, type CareSchool } from './support/care-school';

describe('Importing diets and bus places (e2e)', () => {
  let harness: AccountsHarness;
  let school: CareSchool;

  const send = async (entity: string, dryRun: boolean, lines: string[]) => {
    const { status, body } = await school.staff
      .upload(`/imports/${entity}?dryRun=${dryRun}`, Buffer.from(lines.join('\n')), 'liste.csv')
      .timeout(20_000);
    expect(status, JSON.stringify(body)).toBe(201);
    return body;
  };
  const tryFile = (entity: string, ...lines: string[]) => send(entity, true, lines);
  const importFile = async (entity: string, ...lines: string[]): Promise<number> => {
    const { errors, imported } = await send(entity, false, lines);
    expect(errors).toEqual([]);
    return imported;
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

  it('keeps the allergies when the cell of the file is blank', async () => {
    const file = ['Élève,Régime,Allergies,Actif', 'Élyès Zouari,Standard,,oui'];

    expect(await tryFile('meal-plans', ...file)).toMatchObject({ toImport: 1, notices: [] });
    await importFile('meal-plans', ...file);

    expect(await diets()).toMatchObject([{ allergies: 'Arachides', active: true }]);
  });

  it.each(['non', '-', 'RAS', '0'])(
    'does not take « %s » for the order to erase an allergy, and says so',
    async (typed) => {
      const file = ['Élève,Régime,Allergies', `Élyès Zouari,Standard,${typed}`];

      expect(await tryFile('meal-plans', ...file)).toMatchObject({
        toImport: 0,
        notices: [{ row: 2, message: expect.stringMatching(/« Arachides ».*« aucune »/) }],
      });
      expect(await importFile('meal-plans', ...file)).toBe(0);

      expect(await diets()).toMatchObject([{ allergies: 'Arachides' }]);
    },
  );

  it('lists the allergies that would change before anything is written', async () => {
    const header = 'Élève,Régime,Allergies';
    const replaced = [header, 'Élyès Zouari,Standard,Lait de vache'];
    const erased = [header, 'Élyès Zouari,Standard,Aucune allergie connue'];

    const trials = [
      await tryFile('meal-plans', ...replaced),
      await tryFile('meal-plans', ...erased),
    ];

    expect(trials).toMatchObject([
      {
        toImport: 1,
        imported: 0,
        notices: [{ row: 2, message: 'Allergies : « Arachides » devient « Lait de vache ».' }],
      },
      { toImport: 1, notices: [{ row: 2, message: 'Allergies : « Arachides » sera effacé.' }] },
    ]);
    expect(await diets()).toMatchObject([{ allergies: 'Arachides' }]);
    await importFile('meal-plans', ...replaced);
    expect(await diets()).toMatchObject([{ allergies: 'Lait de vache' }]);
    await importFile('meal-plans', ...erased);
    expect(await diets()).toMatchObject([{ allergies: null }]);
  });

  it('says that a removed diet comes back without its allergies', async () => {
    const { staff } = school;
    const [diet] = await diets();
    await staff.patch(`/meal-plans/${diet.id}`, { allergies: 'Sésame' }).expect(200);
    await staff.delete(`/meal-plans/${diet.id}`).expect(204);
    const file = ['Élève,Régime', 'Élyès Zouari,Halal'];

    expect(await tryFile('meal-plans', ...file)).toMatchObject({
      toImport: 1,
      notices: [{ row: 2, message: expect.stringContaining('« Sésame »') }],
    });
    await importFile('meal-plans', ...file);

    expect(await diets()).toMatchObject([{ regime: 'HALAL', allergies: null }]);
  });

  it('counts only what the file really changes', async () => {
    const file = ['Élève,Régime,Actif', 'Élyès Zouari,Sans porc,oui'];

    expect(await importFile('meal-plans', ...file)).toBe(1);
    expect(await importFile('meal-plans', ...file)).toBe(0);
  });

  it('refuses two lines about the same pupil: nobody knows which one is right', async () => {
    const file = ['Élève,Régime,Allergies', 'Élyès Zouari,Halal,', 'elyes zouari,Halal,Lait'];

    expect(await tryFile('meal-plans', ...file)).toMatchObject({
      errors: [{ row: 3, message: expect.stringContaining('ligne 2') }],
    });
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

  it('reads the way of a bus place in the words of the school', async () => {
    const file = (way: string) => ['Élève,Ligne,Sens', `Nour Ayari,ligne 1,${way}`];

    expect(await importFile('transport-assignments', ...file('Matin'))).toBe(1);
    // The file does not say which way: the pupil has a place on this line already.
    expect(await importFile('transport-assignments', ...file(''))).toBe(0);

    const { body } = await school.staff.get(
      `/transport-assignments?studentId=${school.classmate.id}`,
    );
    expect(body.items).toMatchObject([{ direction: 'MORNING' }]);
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

  it('names every pupil and every line it does not find, and writes nothing', async () => {
    const plans = ['Élève,Régime', 'Élyès Zouari,Autre', 'Inconnue Personne,Halal', 'X Y,Halal'];
    const places = ['Élève,Ligne', 'Inconnue Personne,Ligne 1', 'Élyès Zouari,Ligne 9'];

    for (const dryRun of [true, false]) {
      expect(await send('meal-plans', dryRun, plans)).toMatchObject({
        imported: 0,
        errors: [
          { row: 3, message: expect.stringContaining('« Inconnue Personne »') },
          { row: 4, message: expect.stringContaining('« X Y »') },
        ],
      });
      expect(await send('transport-assignments', dryRun, places)).toMatchObject({
        imported: 0,
        errors: [{ row: 2 }, { row: 3, message: expect.stringContaining('« Ligne 9 »') }],
      });
    }
    expect((await diets()).map((diet: { regime: string }) => diet.regime)).not.toContain('OTHER');
  });
});
