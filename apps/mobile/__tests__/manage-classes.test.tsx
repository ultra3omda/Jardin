import ManageClassesScreen from '@/app/(app)/manage/classes';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

const schoolClass = (id: string, name: string, schoolYear: string, studentCount = 0) => ({
  id,
  name,
  level: name.slice(0, 2),
  schoolYear,
  studentCount,
});

const CLASSES = [
  schoolClass('cp', 'CP-A', '2026-2027', 24),
  schoolClass('cm', 'CM2-A', '2025-2026'),
];

const SALMA = {
  id: 't1',
  firstName: 'Salma',
  lastName: 'Trabelsi',
  email: 'salma@school.test',
  role: 'TEACHER',
  createdAt: '2026-09-01T08:00:00.000Z',
  deletedAt: null,
};

/** A school with classes, one teacher and no subject yet, unless told otherwise. */
async function openClasses(routes: Parameters<typeof fakeSchoolApi>[0] = {}) {
  const calls = fakeSchoolApi({
    'GET /api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    'GET /api/users/teachers': () => ({ items: [SALMA], total: 1 }),
    'GET /api/subjects': () => ({ items: [], total: 0 }),
    ...routes,
  });
  await open(<ManageClassesScreen />);
  return { sent: () => calls.filter(({ route }) => !route.startsWith('GET')) };
}

beforeEach(() => {
  itIs('2027-01-05T09:00:00Z');
  signIn('SCHOOL_ADMIN');
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

describe('Classes of the school', () => {
  it('are those of the school year in progress, and of another one on demand', async () => {
    await openClasses();
    expect(texts()).toContain('CP-A');
    expect(texts()).not.toContain('CM2-A');

    await press('Année scolaire. 2026-2027');
    await press('2025-2026');

    expect(texts()).toContain('CM2-A');
    expect(texts()).not.toContain('CP-A');
  });

  it('can be loaded again after a failure', async () => {
    let isDown = true;
    await openClasses({
      'GET /api/classes': () => (isDown ? refuse(503) : { items: CLASSES, total: 2 }),
    });
    expect(texts()).toContain('Impossible de charger les classes.');

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('CP-A');
  });
});

describe('A new class', () => {
  it('is proposed in the school year in progress, or in the next one, then shown', async () => {
    let classes = CLASSES;
    const { sent } = await openClasses({
      'GET /api/classes': () => ({ items: classes, total: classes.length }),
      'POST /api/classes': () => {
        const created = schoolClass('new', 'CE1-A', '2027-2028');
        classes = [...classes, created];
        return created;
      },
    });
    await press('Nouvelle classe');
    await type('Nom', 'CE1-A');
    await type('Niveau', 'CE1');

    await press('Année scolaire. 2026-2027 (en cours)');
    await press('2027-2028 (à venir)');
    await press('Créer');

    expect(sent()).toEqual([
      {
        route: 'POST /api/classes',
        body: { name: 'CE1-A', level: 'CE1', schoolYear: '2027-2028' },
      },
    ]);
    expect(texts()).toContain('CE1-A');
    expect(buttonNames()).toContain('Année scolaire. 2027-2028');
  });

  it('follows the calendar of the school, not the one of the phone', async () => {
    // Already 1 August in Tunis, still 31 July in universal time.
    itIs('2027-07-31T23:30:00Z');
    await openClasses();

    await press('Nouvelle classe');

    expect(buttonNames()).toContain('Année scolaire. 2027-2028 (en cours)');
  });
});

describe('The teacher of a class', () => {
  it('has the whole class when no subject is chosen', async () => {
    const { sent } = await openClasses({ 'POST /api/classes/cp/teachers': () => ({}) });

    await press('Affecter un enseignant à CP-A');
    await press('Enseignant.');
    await press('Salma Trabelsi');
    expect(buttonNames()).toContain('Matière. Toutes les matières');
    await press('Affecter');

    expect(sent()).toEqual([
      {
        route: 'POST /api/classes/cp/teachers',
        body: { teacherUserId: 't1', isMainTeacher: false },
      },
    ]);
  });

  it('has the subject that was chosen', async () => {
    const { sent } = await openClasses({
      'GET /api/subjects': () => ({ items: [{ id: 's1', name: 'Mathématiques' }], total: 1 }),
      'POST /api/classes/cp/teachers': () => ({}),
    });

    await press('Affecter un enseignant à CP-A');
    await press('Enseignant.');
    await press('Salma Trabelsi');
    await press('Matière.');
    await press('Mathématiques');
    await press('Affecter');

    expect(sent()[0]?.body).toMatchObject({ teacherUserId: 't1', subject: 'Mathématiques' });
  });

  it('is not asked for a school subject in a nursery', async () => {
    signIn('SCHOOL_ADMIN', { type: 'KINDERGARTEN' });
    const { sent } = await openClasses({ 'POST /api/classes/cp/teachers': () => ({}) });

    await press('Affecter un enseignant à CP-A');
    expect(buttonNames().filter((name) => name.startsWith('Matière'))).toEqual([]);
    await press('Enseignant.');
    await press('Salma Trabelsi');
    await press('Affecter');

    expect(sent()).toHaveLength(1);
  });

  it('is not said to be missing when the teachers did not load', async () => {
    await openClasses({ 'GET /api/users/teachers': () => refuse(503) });

    await press('Affecter un enseignant à CP-A');

    expect(texts()).toContain('Impossible de charger les enseignants.');
    expect(buttonNames()).not.toContain('Enseignant. Aucun enseignant');
  });
});

describe('Removing a class', () => {
  it('is asked first, saying what goes with it, and says why the school refused', async () => {
    const message = 'Cette classe a encore 24 élèves. Changez-les de classe avant de la supprimer.';
    const { sent } = await openClasses({
      'DELETE /api/classes/cp': () => refuse(409, { code: 'CLASS_NOT_EMPTY', message }),
    });

    await press('Supprimer CP-A');
    expect(texts()).toContain('Supprimer CP-A ?');
    expect(texts().join('\n')).toMatch(/avec son emploi du temps et ses affectations/);
    expect(sent()).toEqual([]);
    await press('Supprimer');

    expect(texts()).toContain(message);
    expect(texts()).not.toContain('Supprimer CP-A ?');
    expect(texts()).toContain('CP-A');
  });
});
