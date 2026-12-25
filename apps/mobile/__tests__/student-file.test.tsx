import EditStudentScreen from '@/app/(app)/students/edit/[id]';
import StudentDetailScreen from '@/app/(app)/students/[id]';
import type { StudentFile } from '@/lib/api/students';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('@/lib/test-utils/expo-router-mock'),
  Link: ({ children }: { children: unknown }) => children,
}));

const ALI: StudentFile = {
  id: 's1',
  tenantId: 't1',
  firstName: 'Ali',
  lastName: 'Zouari',
  dateOfBirth: '2018-09-15',
  sex: 'M',
  classroom: 'CP-A',
  classId: 'c1',
  class: { id: 'c1', name: 'CP-A', level: 'CP' },
  enrollmentDate: '2024-09-01',
  photoUrl: null,
  status: 'ACTIVE',
  archivedAt: null,
  nationality: 'TN',
  siblingsCount: 1,
  motherTongue: 'ar',
  parentEmail: 'nadia@school.test',
  previousSchooling: null,
  addressLine: '12 rue des Oliviers',
  city: 'Tunis',
  country: 'TN',
  medicalNotes: 'Asthme',
  createdAt: '2024-09-01T08:00:00.000Z',
  updatedAt: '2024-09-01T08:00:00.000Z',
};

/** Opens the file of Ali; `archive` and `restore` change what the school answers next. */
async function openFile(file: StudentFile = ALI, routes: Parameters<typeof fakeSchoolApi>[0] = {}) {
  let current = file;
  const calls = fakeSchoolApi({
    'GET /api/students/s1': () => current,
    'DELETE /api/students/s1': () => {
      current = { ...current, archivedAt: '2027-01-05T09:00:00.000Z' };
      return {};
    },
    'POST /api/students/s1/restore': () => {
      current = { ...current, archivedAt: null };
      return current;
    },
    ...routes,
  });
  await open(<StudentDetailScreen />);
  return calls;
}

const writtenOn = (screen: string[]) => screen.join('\n');

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  visit('/students/s1', { id: 's1' });
});
afterEach(close);

describe('Archiving a pupil', () => {
  it('is asked first, saying that nothing is erased, and can be taken back at once', async () => {
    const calls = await openFile();

    await press("Archiver l'élève");
    expect(texts()).toContain('Archiver Ali Zouari ?');
    expect(writtenOn(texts())).toMatch(/quitte toutes les listes.*Rien n'est effacé/s);
    expect(calls.map(({ route }) => route)).not.toContain('DELETE /api/students/s1');

    await press('Archiver');
    expect(writtenOn(texts())).toMatch(/Cette fiche est archivée/);
    expect(buttonNames()).not.toContain("Modifier l'élève");

    await press('Restaurer');
    expect(writtenOn(texts())).not.toMatch(/Cette fiche est archivée/);
    expect(buttonNames()).toContain("Modifier l'élève");
  });

  it('says why the school refused', async () => {
    const message = 'Cette fiche est en cours de modification.';
    await openFile(ALI, {
      'DELETE /api/students/s1': () => refuse(409, { code: 'NOT_KNOWN_YET', message }),
    });

    await press("Archiver l'élève");
    await press('Archiver');
    expect(texts()).toContain(`Erreur : ${message}`);

    await press('Annuler');
    expect(buttonNames()).toContain("Modifier l'élève");
  });

  it('is for the direction only', async () => {
    signIn('STAFF');
    await openFile({ ...ALI, archivedAt: '2027-01-05T09:00:00.000Z' });

    expect(buttonNames()).not.toContain('Restaurer');
    expect(buttonNames()).not.toContain("Archiver l'élève");
  });
});

describe('What the file shows', () => {
  it('is written the way people say it: dates, country and language', async () => {
    await openFile();

    for (const text of ['15/09/2018', '01/09/2024', 'Tunisie', 'arabe']) {
      expect(texts()).toContain(text);
    }
    for (const code of ['2018-09-15', 'TN', 'ar']) expect(texts()).not.toContain(code);
  });

  it('leads to the marks of the pupil', async () => {
    await openFile();

    await press('Voir le relevé de notes');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/bulletin/[id]',
      params: { id: 's1', name: 'Ali Zouari' },
    });
  });

  it('leaves out what the school does not give to the reader', async () => {
    signIn('TEACHER');
    const { parentEmail, previousSchooling, addressLine, city, country, medicalNotes, ...known } =
      ALI;
    await openFile(known);

    expect(texts()).toContain('Date de naissance');
    for (const label of ['Parent', 'Antécédents', 'Adresse', 'Ville', 'Pays']) {
      expect(texts()).not.toContain(label);
    }
  });

  it.each([
    ['without a class', { classId: null, class: null, classroom: '' }, 'Sans classe'],
    [
      'who left the school',
      { classId: null, class: null, classroom: '', status: 'ALUMNI' as const },
      'Ancien élève',
    ],
  ])('says where a pupil %s is', async (_who, change, expected) => {
    await openFile({ ...ALI, ...change });

    expect(texts()).toContain(expected);
  });

  it('offers to try again when it could not be loaded', async () => {
    let isDown = true;
    await openFile(ALI, { 'GET /api/students/s1': () => (isDown ? refuse(503) : ALI) });
    expect(texts()).toContain("Impossible de charger la fiche de l'élève.");

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('Ali Zouari');
  });

  it('says that a pupil does not exist, which trying again will not change', async () => {
    await openFile(ALI, { 'GET /api/students/s1': () => refuse(404) });

    expect(texts()).toContain('Élève introuvable.');
    expect(buttonNames()).not.toContain('Réessayer');
  });
});

describe('Correcting a pupil', () => {
  it('can be tried again when the file could not be loaded', async () => {
    let isDown = true;
    fakeSchoolApi({
      'GET /api/students/s1': () => (isDown ? refuse(503) : ALI),
      'GET /api/classes': () => ({ items: [], total: 0 }),
    });
    await open(<EditStudentScreen />);
    expect(texts()).toContain("Impossible de charger la fiche de l'élève.");

    isDown = false;
    await press('Réessayer');
    expect(buttonNames()).toContain('Enregistrer');
  });
});
