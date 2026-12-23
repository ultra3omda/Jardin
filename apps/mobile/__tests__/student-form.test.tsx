import { StudentForm } from '@/components/students/student-form';
import type { StudentSummary } from '@/lib/api/students';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const CLASSES = { items: [{ id: 'c1', name: 'CP-A', level: 'CP' }], total: 1 };
const NADIA = { id: 'u1', firstName: 'Nadia', lastName: 'Zouari', email: 'nadia@school.test' };

function parentList(parents: unknown[]) {
  return { items: parents, total: parents.length };
}

async function fillIdentityAndClass(): Promise<void> {
  await type('Prénom', 'Ali');
  await type('Nom', 'Zouari');
  await type('Date de naissance', '2018-09-15');
  await press('Sexe.');
  await press('Masculin');
  await press('Classe.');
  await press('CP-A');
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(close);

describe('New pupil', () => {
  it('is created with an existing parent', async () => {
    const calls = fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'GET /api/users/parents': () => parentList([NADIA]),
      'POST /api/students': () => ({ id: 's1' }),
    });
    const onSuccess = jest.fn();
    await open(<StudentForm mode="create" onSuccess={onSuccess} onCancel={jest.fn()} />);

    await fillIdentityAndClass();
    await press('Parent / tuteur.');
    await press('Nadia Zouari');
    await press("Créer l'élève");

    expect(calls.at(-1)).toEqual({
      route: 'POST /api/students',
      body: {
        firstName: 'Ali',
        lastName: 'Zouari',
        dateOfBirth: '2018-09-15',
        sex: 'M',
        classId: 'c1',
        classroom: 'CP-A',
        parentEmail: 'nadia@school.test',
        parentRelationType: 'MOTHER',
        siblingsCount: 0,
      },
    });
    expect(onSuccess).toHaveBeenCalledWith({ id: 's1' });
  });

  it('can have their parent created on the spot, and selected', async () => {
    const parents: unknown[] = [];
    const calls = fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'GET /api/users/parents': () => parentList(parents),
      'POST /api/users/parents': () => {
        parents.push(NADIA);
        return { ...NADIA, phone: '+216 22 345 678', tempPassword: 'nadia1234' };
      },
    });
    await open(<StudentForm mode="create" onSuccess={jest.fn()} onCancel={jest.fn()} />);
    expect(buttonNames()).toContain('Parent / tuteur. Aucun parent');

    await press('+ Créer un nouveau parent');
    await type('Prénom', 'Nadia');
    await type('Nom', 'Zouari');
    await type('Email', ' nadia@school.test ');
    await type('Téléphone', '+216 22 345 678');
    await press('Créer le parent');

    expect(calls).toContainEqual({
      route: 'POST /api/users/parents',
      body: {
        firstName: 'Nadia',
        lastName: 'Zouari',
        email: 'nadia@school.test',
        phone: '+216 22 345 678',
      },
    });
    expect(texts()).toContain('nadia1234');

    await press('Terminé');
    expect(buttonNames()).toContain('Parent / tuteur. Nadia Zouari');
  });

  it.each([
    ['parents', 'GET /api/users/parents', 'Impossible de charger les parents.', 'Aucun parent'],
    ['classes', 'GET /api/classes', 'Impossible de charger les classes.', 'Aucune classe'],
  ])('reports %s that did not load, and asks again', async (_what, route, message, emptyText) => {
    let isDown = true;
    const answers = {
      'GET /api/classes': CLASSES,
      'GET /api/users/parents': parentList([NADIA]),
    } as Record<string, unknown>;
    const whenUp = (path: string) => () => (isDown && path === route ? refuse(503) : answers[path]);
    fakeSchoolApi({
      'GET /api/classes': whenUp('GET /api/classes'),
      'GET /api/users/parents': whenUp('GET /api/users/parents'),
    });
    await open(<StudentForm mode="create" onSuccess={jest.fn()} onCancel={jest.fn()} />);
    expect(texts()).toContain(message);
    expect(texts()).not.toContain(emptyText);

    isDown = false;
    await press('Réessayer');
    expect(texts()).not.toContain(message);
  });
});

describe('Existing pupil', () => {
  const ALI = {
    id: 's1',
    firstName: 'Ali',
    lastName: 'Zouari',
    dateOfBirth: '2018-09-15',
    sex: 'M',
    classroom: 'CP-A',
    classId: 'c1',
    enrollmentDate: '2024-09-01',
    parentEmail: 'nadia@school.test',
    siblingsCount: 1,
  } as StudentSummary;

  // The API would only change the contact address: the former parent would keep
  // their access to the pupil and the new one would not get any.
  it('is saved without touching the parent, shown for information', async () => {
    const calls = fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'GET /api/users/parents': () => parentList([NADIA]),
      'PATCH /api/students/s1': () => ALI,
    });
    await open(
      <StudentForm mode="edit" student={ALI} onSuccess={jest.fn()} onCancel={jest.fn()} />,
    );
    expect(buttonNames().filter((name) => /parent/i.test(name))).toEqual([]);

    await type('Ville', 'Sousse');
    await press('Enregistrer');

    const saved = calls.at(-1);
    expect(saved?.route).toBe('PATCH /api/students/s1');
    expect(saved?.body).toMatchObject({ firstName: 'Ali', city: 'Sousse', classId: 'c1' });
    expect(saved?.body).not.toHaveProperty('parentEmail');
    expect(saved?.body).not.toHaveProperty('parentRelationType');
  });
});
