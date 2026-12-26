/** Homework on a phone: given and followed by the teacher, read by the parents. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { ReactElement } from 'react';
import { Linking, Platform } from 'react-native';

import ParentHomeworkScreen from '@/app/(app)/parent/homework';
import HomeworkDetailScreen from '@/app/(app)/pedagogy/homework/[id]';
import HomeworkListScreen from '@/app/(app)/pedagogy/homework/index';
import NewHomeworkScreen from '@/app/(app)/pedagogy/homework/new';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const LIST = 'GET /api/homework';
const GIVE = 'POST /api/homework';
const FOLLOW = 'GET /api/homework/h1';
const RECORD = 'PUT /api/homework/h1/submissions';
const FAMILY = 'GET /api/homework/my-children';

const UNAVAILABLE = { code: 'TEMPORARILY_UNAVAILABLE' };

/** Half past midnight on Thursday 15 October in Tunis; still Wednesday in London. */
const NOW = Date.parse('2026-10-14T23:30:00.000Z');

const homework = (id: string, title: string, rest: object = {}) => ({
  id,
  classId: 'c1',
  className: 'CP A',
  subjectId: null,
  subjectName: 'Maths',
  title,
  instructions: 'Page 42, les trois premiers.',
  attachmentUrl: null,
  dueDate: '2026-10-22T00:00:00.000Z',
  createdById: 'teacher',
  submissionCount: 0,
  submittedCount: 0,
  createdAt: '',
  updatedAt: '',
  ...rest,
});

const submission = (studentId: string, studentName: string, rest: object = {}) => ({
  id: '',
  studentId,
  studentName,
  inClass: true,
  status: 'PENDING',
  submittedAt: null,
  feedback: null,
  ...rest,
});

const page = (items: object[]) => json(200, { items, total: items.length });

type Handlers = Parameters<typeof installFakeApi>[0];

async function open(screen: ReactElement, user: AuthUser = TEACHER): Promise<Screen> {
  await openSession(sessionOf(user, 'current'));
  return render(<WithQueries>{screen}</WithQueries>);
}

beforeEach(() => {
  useFakeClock(NOW);
  visit('/');
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

describe('the homework of a teacher', () => {
  it('is read nearest first too by those who give it', async () => {
    const due = (day: string) => ({ dueDate: `${day}T00:00:00.000Z` });
    installFakeApi({
      [LIST]: () =>
        page([
          homework('h1', 'Plus loin', due('2026-11-05')),
          homework('h2', 'Demain', due('2026-10-16')),
          homework('h3', 'Hier', due('2026-10-14')),
          homework('h4', 'Ce soir', due('2026-10-15')),
        ]),
    });

    const screen = await open(<HomeworkListScreen />);

    const read = [
      "Pour aujourd'hui",
      'Ce soir',
      'Pour demain',
      'Demain',
      'Plus tard',
      'Plus loin',
      'Déjà passés',
      'Hier',
    ];
    expect(screen.texts().filter((text) => read.includes(text))).toEqual(read);
  });

  it('comes by pages', async () => {
    const all = Array.from({ length: 21 }, (_, i) => homework(`h${i}`, `Exercice ${i}`));
    installFakeApi({
      [LIST]: ({ query }) =>
        json(200, { items: query.page === '2' ? all.slice(20) : all.slice(0, 20), total: 21 }),
    });
    const screen = await open(<HomeworkListScreen />);
    expect(screen.shows('Exercice 0')).toBe(true);
    expect(screen.shows('22 oct. 2026')).toBe(true);
    expect(screen.shows('Exercice 20')).toBe(false);

    await screen.press('Voir les devoirs précédents');

    expect(screen.shows('Exercice 20')).toBe(true);
  });
});

describe('giving homework', () => {
  const CLASSES = [
    { id: 'c0', name: 'CP A', level: 'CP', schoolYear: '2025-2026' },
    { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  ];

  function openForm(others: Handlers = {}): FakeApi {
    return installFakeApi({
      'GET /api/classes': () => page(CLASSES),
      'GET /api/subjects': () => page([]),
      [GIVE]: () => json(201, homework('new', 'Lecture')),
      ...others,
    });
  }

  it('is for a week later at the school, and for the only class the teacher has', async () => {
    const api = openForm();
    const screen = await open(<NewHomeworkScreen />);

    expect(screen.field('Échéance').props.value).toBe('2026-10-22');
    await screen.type('Titre', 'Lecture');
    await screen.type('Consigne', 'Lire la page 12.');
    await screen.press('Créer');

    expect(api.callsTo('GET /api/classes')[0]?.query).toEqual({ mine: 'true' });
    expect(api.callsTo(GIVE)[0]?.body).toEqual({
      classId: 'c1',
      title: 'Lecture',
      instructions: 'Lire la page 12.',
      dueDate: '2026-10-22',
    });
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/(app)/pedagogy/homework/[id]',
      params: { id: 'new' },
    });
  });

  it('is given once, even when the button is pressed twice in a row', async () => {
    const api = openForm();
    const screen = await open(<NewHomeworkScreen />);
    await screen.type('Titre', 'Lecture');
    await screen.type('Consigne', 'Lire la page 12.');
    await pressTwice(screen, 'Créer');

    expect(api.callsTo(GIVE)).toHaveLength(1);
  });

  it('refuses a day that does not exist', async () => {
    const api = openForm();
    const screen = await open(<NewHomeworkScreen />);
    await screen.type('Titre', 'Lecture');
    await screen.type('Consigne', 'Lire la page 12.');
    await screen.type('Échéance', '2026-02-30');
    await screen.press('Créer');

    expect(screen.shows('Écrivez la date ainsi : 2026-10-15')).toBe(true);
    expect(api.callsTo(GIVE)).toEqual([]);
  });

  it('says when the classes could not be loaded, and asks for them again', async () => {
    let isDown = true;
    openForm({ 'GET /api/classes': () => (isDown ? json(403, {}) : page(CLASSES)) });
    const screen = await open(<NewHomeworkScreen />);
    expect(screen.shows('Impossible de charger les classes.')).toBe(true);

    isDown = false;
    await screen.press('Réessayer');
    expect(screen.allByRole('button', 'Classe. CP A')).toHaveLength(1);
  });

  it('can go on when no file is chosen after all, and says when one is not sent', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const file = new File(['%PDF'], 'fiche.pdf', { type: 'application/pdf' });
    const chooser = { files: [file], oncancel: jest.fn(), onchange: jest.fn(), click: jest.fn() };
    Object.assign(globalThis, { document: { createElement: () => chooser } });
    openForm({
      'POST /api/homework/attachment-upload-url': () => json(503, UNAVAILABLE),
    });
    const screen = await open(<NewHomeworkScreen />);
    const isWaiting = () => screen.shows('Envoi…');

    await screen.press('Joindre un fichier');
    expect(isWaiting()).toBe(true);
    await screen.run(() => chooser.oncancel());
    expect(isWaiting()).toBe(false);

    await screen.press('Joindre un fichier');
    await screen.run(() => chooser.onchange());
    expect(isWaiting()).toBe(false);
    expect(screen.shows('Klasso est très sollicité')).toBe(true);
  });

  it('keeps what was typed when it is not saved, and says why', async () => {
    const api = openForm({ [GIVE]: () => json(503, UNAVAILABLE) });
    const screen = await open(<NewHomeworkScreen />);
    await screen.type('Titre', 'Lecture');
    await screen.type('Consigne', 'Lire la page 12.');
    await screen.press('Créer');

    expect(screen.shows("Le devoir n'est pas enregistré. Klasso est très sollicité")).toBe(true);
    expect(screen.field('Titre').props.value).toBe('Lecture');
    expect(router.replace).not.toHaveBeenCalled();

    await screen.press('Créer');
    expect(api.callsTo(GIVE)).toHaveLength(2);
  });
});

describe('following what is handed in', () => {
  const PUPILS = [submission('s1', 'Aya Ben Ali'), submission('s2', 'Yassine Trabelsi')];

  const answer = (submissions: object[]) => ({
    homework: homework('h1', 'Exercices'),
    submissions,
  });

  function follow(others: Handlers = {}): FakeApi {
    visit('/pedagogy/homework/h1', { id: 'h1' });
    return installFakeApi({
      [FOLLOW]: () => json(200, answer(PUPILS)),
      [RECORD]: ({ body }) => {
        const { studentId, status } = body as { studentId: string; status: string };
        return json(
          200,
          answer(PUPILS.map((s) => (s.studentId === studentId ? { ...s, status } : s))),
        );
      },
      ...others,
    });
  }

  function isChosen(screen: Screen, name: string): boolean {
    const { accessibilityState } = screen.byRole('radio', name).props;
    return (accessibilityState as { checked: boolean }).checked;
  }

  it('records one pupil after the other, without waiting for the first', async () => {
    let finishFirst = (): void => undefined;
    const api = follow({
      [RECORD]: ({ body }, nth) => {
        const { studentId, status } = body as { studentId: string; status: string };
        const given = PUPILS.map((s) => (s.studentId === studentId ? { ...s, status } : s));
        // The answer about the first pupil comes last, and knows nothing of the second.
        if (nth > 1) return json(200, answer(given));
        return new Promise((resolve) => {
          finishFirst = () => resolve(json(200, answer(given)));
        });
      },
    });
    const screen = await open(<HomeworkDetailScreen />);

    await screen.press('Aya Ben Ali : Rendu', 'radio');
    await screen.press('Yassine Trabelsi : Rendu en retard', 'radio');
    expect(isChosen(screen, 'Aya Ben Ali : Rendu')).toBe(true);
    await screen.run(() => finishFirst());

    expect(api.callsTo(RECORD).map(({ body }) => body)).toEqual([
      { studentId: 's1', status: 'SUBMITTED' },
      { studentId: 's2', status: 'LATE' },
    ]);
    expect(isChosen(screen, 'Aya Ben Ali : Rendu')).toBe(true);
    expect(isChosen(screen, 'Yassine Trabelsi : Rendu en retard')).toBe(true);
  });

  it('says when a status is not saved, and shows the one that is', async () => {
    follow({ [RECORD]: () => json(503, UNAVAILABLE) });
    const screen = await open(<HomeworkDetailScreen />);

    await screen.press('Aya Ben Ali : Rendu', 'radio');

    expect(screen.shows("« Rendu » n'est pas enregistré. Klasso est très sollicité")).toBe(true);
    expect(isChosen(screen, 'Aya Ben Ali : À rendre')).toBe(true);
  });

  it('tells apart the pupils who left the class', async () => {
    const gone = submission('s3', 'Zied Mejri', { inClass: false, status: 'SUBMITTED' });
    follow({ [FOLLOW]: () => json(200, answer([...PUPILS, gone])) });

    const screen = await open(<HomeworkDetailScreen />);

    expect(screen.texts().filter((text) => text === "N'est plus dans la classe")).toHaveLength(1);
  });

  it('says when nobody is in the class yet', async () => {
    follow({ [FOLLOW]: () => json(200, answer([])) });

    const screen = await open(<HomeworkDetailScreen />);

    expect(screen.shows('Aucun élève dans cette classe')).toBe(true);
  });
});

describe('the homework a parent reads', () => {
  const forChild = (id: string, title: string, rest: object = {}) => ({
    ...homework(id, title),
    studentId: 's1',
    studentName: 'Aya Ben Ali',
    status: 'PENDING',
    recorded: false,
    ...rest,
  });

  const past = { dueDate: '2026-10-14T00:00:00.000Z' };

  it('is not said to be missing when the teacher recorded nothing about it', async () => {
    installFakeApi({
      [FAMILY]: () =>
        page([
          forChild('h1', 'Pour demain'),
          forChild('h2', 'Dictée passée', past),
          forChild('h3', 'Exposé rendu', { ...past, status: 'SUBMITTED', recorded: true }),
          forChild('h4', 'Fiche oubliée', { ...past, recorded: true }),
        ]),
    });

    const screen = await open(<ParentHomeworkScreen />, PARENT);

    const statuses = ['À rendre', 'Rendu', 'Échéance passée'];
    expect(screen.texts().filter((text) => statuses.includes(text))).toEqual([
      'À rendre',
      'Échéance passée',
      'Rendu',
      'À rendre',
    ]);
    expect(screen.shows('Pour le jeudi 22 octobre 2026')).toBe(true);
  });

  it('opens its file, but never an address that is not one of a site', async () => {
    installFakeApi({
      [FAMILY]: () =>
        page([
          forChild('h1', 'Lecture', { attachmentUrl: 'https://assets.example.test/sheet.pdf' }),
          forChild('h2', 'Dictée', { attachmentUrl: 'javascript:alert(1)' }),
        ]),
    });
    const opening = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await open(<ParentHomeworkScreen />, PARENT);
    expect(screen.shows('Dictée')).toBe(true);

    await screen.press('Ouvrir la pièce jointe', 'link');

    expect(opening.mock.calls).toEqual([['https://assets.example.test/sheet.pdf']]);
  });

  it('reads nearest first, whatever order the school sends, and what is over last', async () => {
    const due = (day: string) => ({ dueDate: `${day}T00:00:00.000Z` });
    installFakeApi({
      [FAMILY]: () =>
        page([
          forChild('h1', 'Dans trois semaines', due('2026-11-05')),
          forChild('h2', 'Lundi prochain', due('2026-10-19')),
          forChild('h3', 'Samedi', due('2026-10-17')),
          forChild('h4', 'Demain', due('2026-10-16')),
          forChild('h5', 'Ce soir', due('2026-10-15')),
          forChild('h6', 'Hier', due('2026-10-14')),
        ]),
    });

    const screen = await open(<ParentHomeworkScreen />, PARENT);

    const read = [
      "Pour aujourd'hui",
      'Ce soir',
      'Pour demain',
      'Demain',
      'Cette semaine',
      'Samedi',
      'Plus tard',
      'Dans trois semaines',
      'Lundi prochain',
      'Déjà passés',
      'Hier',
    ];
    expect(screen.texts().filter((text) => read.includes(text))).toEqual(read);
    // Due today is not over: nothing says so before the day has passed.
    expect(screen.texts().filter((text) => text === 'Échéance passée')).toHaveLength(1);
  });

  it('comes by pages, one line for each child', async () => {
    const twins = ['s1', 's2'].flatMap((studentId) =>
      Array.from({ length: 15 }, (_, i) => forChild(`h${i}`, `Exercice ${i}`, { studentId })),
    );
    const last = forChild('h15', 'Exercice 15');
    const api = installFakeApi({
      [FAMILY]: ({ query }) =>
        json(200, { items: query.page === '2' ? [last] : twins, total: twins.length + 1 }),
    });
    const screen = await open(<ParentHomeworkScreen />, PARENT);
    expect(screen.texts().filter((text) => text === 'Exercice 3')).toHaveLength(2);

    await screen.press('Voir les devoirs précédents');

    expect(screen.shows('Exercice 15')).toBe(true);
    expect(screen.allByRole('button', 'Voir les devoirs précédents')).toEqual([]);
    expect(api.callsTo(FAMILY)).toHaveLength(2);
  });
});
