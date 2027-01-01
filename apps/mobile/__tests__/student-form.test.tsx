import { useState } from 'react';
import { act } from 'react-test-renderer';

import { StudentForm } from '@/components/students/student-form';
import type { StudentFile } from '@/lib/api/students';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

const schoolClass = (id: string, name: string, schoolYear: string) => ({
  id,
  name,
  level: name.slice(0, 2),
  schoolYear,
});
const CLASSES = {
  items: [
    schoolClass('next', 'CP-A', '2027-2028'),
    schoolClass('c1', 'CP-A', '2026-2027'),
    schoolClass('c2', 'CP-B', '2026-2027'),
    schoolClass('old', 'CP-A', '2025-2026'),
  ],
  total: 4,
};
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
  await press('CP-A, 2026-2027');
}

beforeEach(() => {
  itIs('2027-01-05T09:00:00Z');
  signIn('SCHOOL_ADMIN');
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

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
    await press('Parent ou tuteur.');
    await press('Nadia Zouari');
    await press("Inscrire l'élève");

    expect(calls).toContainEqual({
      route: 'POST /api/students',
      body: {
        firstName: 'Ali',
        lastName: 'Zouari',
        dateOfBirth: '2018-09-15',
        sex: 'M',
        classId: 'c1',
        parentEmail: 'nadia@school.test',
        parentRelationType: 'MOTHER',
        siblingsCount: 0,
      },
    });
    expect(onSuccess).toHaveBeenCalledWith({ id: 's1' });
  });

  it('can join a class of this year or of the next, not of a year that is over', async () => {
    fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'GET /api/users/parents': () => parentList([NADIA]),
    });
    await open(<StudentForm mode="create" onSuccess={jest.fn()} onCancel={jest.fn()} />);

    await press('Classe.');

    const offered = new Set(buttonNames().filter((name) => name.startsWith('CP')));
    expect([...offered]).toEqual(['CP-A, 2026-2027', 'CP-B, 2026-2027', 'CP-A, 2027-2028']);
  });

  it('can have their parent created on the spot, and selected', async () => {
    const parents: unknown[] = [];
    const calls = fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'GET /api/users/parents': () => parentList(parents),
      'POST /api/users/parents': () => {
        parents.push(NADIA);
        return { ...NADIA, phone: '+216 22 345 678', hasAccess: true, tempPassword: 'nadia1234' };
      },
    });
    await open(<StudentForm mode="create" onSuccess={jest.fn()} onCancel={jest.fn()} />);
    expect(buttonNames()).toContain('Parent ou tuteur. Aucun parent');

    await press('Créer un nouveau parent');
    await type('Prénom', 'Nadia');
    await type('Nom', 'Zouari');
    await type('E-mail', ' nadia@school.test ');
    await type('Téléphone', '+216 22 345 678');
    await press('Créer');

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

    await press("J'ai noté le mot de passe");
    expect(buttonNames()).toContain('Parent ou tuteur. Nadia Zouari');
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
    addressLine: '12 rue des Oliviers',
    city: 'Tunis',
    medicalNotes: 'Asthme, inhalateur dans le cartable',
  } as StudentFile;

  async function edit(student: StudentFile) {
    const calls = fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'PATCH /api/students/s1': () => ALI,
    });
    const onSuccess = jest.fn();
    await open(
      <StudentForm mode="edit" student={student} onSuccess={onSuccess} onCancel={jest.fn()} />,
    );
    const saved = () => calls.filter(({ route }) => route.startsWith('PATCH'));
    return { saved, onSuccess };
  }

  // The parents of a pupil are links, changed on the website: the address shown here is for
  // information.
  it('is saved with what was changed and nothing else, their parent least of all', async () => {
    const { saved, onSuccess } = await edit(ALI);
    expect(buttonNames().filter((name) => /parent/i.test(name))).toEqual([]);

    await type('Ville', 'Sousse');
    await press('Enregistrer');

    expect(saved()).toEqual([{ route: 'PATCH /api/students/s1', body: { city: 'Sousse' } }]);
    expect(onSuccess).toHaveBeenCalledWith(ALI);
  });

  it('keeps what a colleague corrected while the form was open', async () => {
    const calls = fakeSchoolApi({
      'GET /api/classes': () => CLASSES,
      'PATCH /api/students/s1': () => ALI,
    });
    let hearOf: (student: StudentFile) => void = () => undefined;
    function OpenFile() {
      const [student, setStudent] = useState(ALI);
      hearOf = setStudent;
      return (
        <StudentForm mode="edit" student={student} onSuccess={jest.fn()} onCancel={jest.fn()} />
      );
    }
    await open(<OpenFile />);

    await type('Ville', 'Sousse');
    // The page asks for the file again when the phone wakes up, for instance.
    await act(async () => hearOf({ ...ALI, addressLine: '3 rue de Marseille' }));
    await press('Enregistrer');

    expect(calls.filter(({ route }) => route.startsWith('PATCH'))).toEqual([
      { route: 'PATCH /api/students/s1', body: { city: 'Sousse' } },
    ]);
  });

  it('loses the medical notes, the address and the city that were erased', async () => {
    const { saved } = await edit(ALI);

    await type('Notes médicales', '');
    await type('Adresse', '  ');
    await type('Ville', '');
    await press('Enregistrer');

    expect(saved().map(({ body }) => body)).toEqual([
      { medicalNotes: null, addressLine: null, city: null },
    ]);
  });

  it('can be corrected without being put in a class they are not in', async () => {
    const { saved } = await edit({ ...ALI, classId: null, classroom: '' });
    expect(buttonNames()).toContain('Classe. Sans classe');

    await type('Prénom', 'Aly');
    await press('Enregistrer');

    expect(saved().map(({ body }) => body)).toEqual([{ firstName: 'Aly' }]);
  });

  it('can be taken out of their class', async () => {
    const { saved } = await edit(ALI);

    await press('Classe. CP-A');
    await press('Sans classe');
    await press('Enregistrer');

    expect(saved().map(({ body }) => body)).toEqual([{ classId: null }]);
  });

  it('is still shown in a class of a year that is over', async () => {
    await edit({ ...ALI, classId: 'old' });

    expect(buttonNames()).toContain('Classe. CP-A, 2025-2026');
  });

  it('keeps the date of enrolment, which cannot be empty', async () => {
    const { saved } = await edit(ALI);

    await type("Date d'inscription", '');
    await press('Enregistrer');

    expect(saved()).toEqual([]);
    expect(texts()).toContain("Date d'inscription requise");
  });

  it('is not sent when nothing was changed', async () => {
    const { saved, onSuccess } = await edit(ALI);

    await press('Enregistrer');

    expect(saved()).toEqual([]);
    expect(onSuccess).toHaveBeenCalledWith(ALI);
  });
});
