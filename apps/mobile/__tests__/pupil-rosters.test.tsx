import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { AssignStudentsSheet } from '@/components/transport/assign-students-sheet';
import type { BusRoute } from '@/lib/api/transport';
import { fakeRegister } from './support/fake-register';
import {
  fakeSchoolApi,
  LARGE_SCHOOL,
  pupil,
  pupilRoutes,
  refuse,
  signIn,
} from './support/fake-school-api';
import { close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const PUPILS = [pupil('p1', 'Lina', 'Trabelsi'), pupil('p2', 'Ali', 'Zouari')];

beforeEach(() => signIn('STAFF'));
afterEach(close);

describe('Diets of the canteen', () => {
  const HALAL_FOR_ALI = { id: 'mp1', studentId: 'p2', regime: 'HALAL', allergies: 'Arachides' };

  it('lists every pupil with their diet', async () => {
    fakeSchoolApi({
      ...pupilRoutes(PUPILS),
      'GET /api/meal-plans': () => ({ items: [HALAL_FOR_ALI], total: 1 }),
    });
    await open(<MealPlansSection />);

    expect(texts()).toEqual([
      '2 élèves',
      'Lina Trabelsi',
      'Régime non défini',
      'Ali Zouari',
      'Halal · allergies : Arachides',
    ]);
  });

  it('reports a failure instead of an empty school when the pupils do not load', async () => {
    fakeSchoolApi({
      'GET /api/students/directory': () => refuse(503),
      'GET /api/meal-plans': () => ({ items: [HALAL_FOR_ALI], total: 1 }),
    });
    await open(<MealPlansSection />);

    expect(texts()).not.toContain('Aucun élève');
    expect(texts()).toContain('Réessayer');
  });

  it('never presents a diet that did not load as a missing one', async () => {
    let isDown = true;
    fakeSchoolApi({
      ...pupilRoutes(PUPILS),
      'GET /api/meal-plans': () => (isDown ? refuse(503) : { items: [HALAL_FOR_ALI], total: 1 }),
    });
    await open(<MealPlansSection />);
    expect(texts()).not.toContain('Régime non défini');

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('Halal · allergies : Arachides');
  });

  it('knows the allergy of every pupil of a large school, and finds one by name', async () => {
    const diets = LARGE_SCHOOL.map(({ id }) => ({
      id: `mp-${id}`,
      studentId: id,
      regime: 'HALAL',
      allergies: id === 'zouari' ? 'Arachides' : null,
    }));
    fakeSchoolApi({ ...pupilRoutes(LARGE_SCHOOL), ...fakeRegister('/api/meal-plans', diets) });
    await open(<MealPlansSection />);
    expect(texts()).toContain('600 élèves');

    await type('Rechercher un élève', 'zouari ali');
    expect(texts()).toEqual(['1 élève sur 600', 'Ali Zouari', 'Halal · allergies : Arachides']);

    await type('Rechercher un élève', 'nobody');
    expect(texts()).toContain('Aucun résultat pour « nobody »');
  });

  it('asks before it removes a diet, and says what the kitchen will no longer see', async () => {
    const calls = fakeSchoolApi({
      ...pupilRoutes(PUPILS),
      ...fakeRegister('/api/meal-plans', [HALAL_FOR_ALI]),
    });
    const removals = () => calls.filter(({ route }) => route.startsWith('DELETE'));
    await open(<MealPlansSection />);
    await press('Ali Zouari');
    await press('Supprimer ce régime');

    expect(texts()).toContain('Supprimer le régime de Ali Zouari ?');
    expect(texts().join()).toContain('La cantine ne verra plus ce régime');
    expect(removals()).toEqual([]);

    await press('Supprimer');
    expect(removals()).toEqual([{ route: 'DELETE /api/meal-plans/mp1', body: undefined }]);
    expect(texts()).toEqual([
      '2 élèves',
      'Lina Trabelsi',
      'Régime non défini',
      'Ali Zouari',
      'Régime non défini',
    ]);
  });

  it('says that a diet is still there when it could not be removed', async () => {
    fakeSchoolApi({
      ...pupilRoutes(PUPILS),
      ...fakeRegister('/api/meal-plans', [HALAL_FOR_ALI]),
      'DELETE /api/meal-plans/mp1': () => refuse(503),
    });
    await open(<MealPlansSection />);
    await press('Ali Zouari');
    await press('Supprimer ce régime');
    await press('Supprimer');

    expect(texts().join()).toContain("Rien n'est supprimé.");
  });
});

describe('Pupils of a bus line', () => {
  const LINE: BusRoute = {
    id: 'r1',
    name: 'Ligne Nord',
    departureTime: '07:15',
    status: 'ACTIVE',
    stops: [],
    assignmentCount: 1,
    createdAt: '',
    updatedAt: '',
  };
  const LINA_ON_BOARD = { items: [{ id: 'a1', studentId: 'p1', routeId: 'r1' }], total: 1 };

  function openSheet() {
    const onClose = jest.fn();
    return open(<AssignStudentsSheet route={LINE} visible onClose={onClose} />).then(() => onClose);
  }

  it('saves the pupils added to and removed from the line', async () => {
    const calls = fakeSchoolApi({
      ...pupilRoutes(PUPILS),
      'GET /api/transport-assignments': () => LINA_ON_BOARD,
      'POST /api/transport-assignments': () => ({}),
      'DELETE /api/transport-assignments/a1': () => ({}),
    });
    const onClose = await openSheet();

    await press('Lina Trabelsi');
    await press('Ali Zouari');
    await press('Enregistrer');

    expect(calls).toContainEqual({
      route: 'POST /api/transport-assignments',
      body: { studentId: 'p2', routeId: 'r1', direction: 'BOTH' },
    });
    expect(calls.map((call) => call.route)).toContain('DELETE /api/transport-assignments/a1');
    expect(onClose).toHaveBeenCalled();
  });

  it.each([
    ['the pupils', 'GET /api/students/directory'],
    ['the current passengers', 'GET /api/transport-assignments'],
  ])('cannot be saved when %s did not load', async (_what, brokenRoute) => {
    fakeSchoolApi({
      ...pupilRoutes(PUPILS),
      'GET /api/transport-assignments': () => LINA_ON_BOARD,
      [brokenRoute]: () => refuse(503),
    });
    await openSheet();

    expect(texts()).toContain('Impossible de charger les élèves de la ligne.');
    await expect(press('Enregistrer')).rejects.toThrow('disabled');
  });
});
