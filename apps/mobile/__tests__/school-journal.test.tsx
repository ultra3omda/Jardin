/** The journal of the day, as the staff fills it and as parents read it on a phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import SchoolLifeScreen from '@/app/(app)/life';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { installFakeApi, json, type ApiCall, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const LIST = 'GET /api/journal';
const ADD = 'POST /api/journal';
const GROUP = 'POST /api/journal/bulk';

const UNAVAILABLE = { code: 'TEMPORARILY_UNAVAILABLE' };

/** Half past midnight in Tunis, still the day before in UTC. */
const NOW = Date.parse('2026-10-14T23:30:00.000Z');
const TODAY = '2026-10-15';

const CONTENT = {
  meals: null,
  nap: null,
  mood: null,
  bathroom: null,
  activitiesNote: null,
  generalNote: null,
  photoUrl: null,
};

type Entry = { id: string; studentId: string; studentName: string; date: string } & {
  [field in keyof typeof CONTENT]: string | null;
};

function entry(id: string, studentId: string, studentName: string, rest: Partial<Entry> = {}) {
  return { id, studentId, studentName, date: TODAY, ...CONTENT, ...rest };
}

const AZIZ = entry('e1', 's1', 'Aziz Ayari', {
  meals: 'Tout mangé',
  mood: 'HAPPY',
  bathroom: 'Deux fois',
  activitiesNote: 'Peinture',
  generalNote: 'Une belle journée.',
  photoUrl: 'https://assets.klasso.test/journal/t1/aziz.jpg',
});

const CLASSES = [
  { id: 'next', name: 'Petite section', level: 'PS', schoolYear: '2027-2028' },
  { id: 'c1', name: 'Petite section', level: 'PS', schoolYear: '2026-2027' },
  { id: 'c2', name: 'Moyenne section', level: 'MS', schoolYear: '2026-2027' },
];

const roll = (studentId: string, firstName: string, lastName: string, status: string | null) => ({
  studentId,
  firstName,
  lastName,
  status,
  notes: null,
  recordedIn: null,
});

const ROLL = [
  roll('s1', 'Aziz', 'Ayari', 'PRESENT'),
  roll('s2', 'Baya', 'Bouzid', 'ABSENT'),
  roll('s3', 'Chedi', 'Chaouch', null),
];

type Handlers = Parameters<typeof installFakeApi>[0];

/** A school whose journal remembers what is written, like the real one. */
function openSchool(entries: Entry[], others: Handlers = {}): FakeApi {
  let stored = entries;

  function matching({ date, classId, studentId }: Record<string, string>) {
    return stored
      .filter((e) => !date || e.date === date)
      .filter(() => !classId || classId === 'c1')
      .filter((e) => !studentId || e.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function write(studentId: string, date: string, changes: Partial<Entry>): Entry {
    const line = ROLL.find((l) => l.studentId === studentId)!;
    const known = stored.find((e) => e.studentId === studentId && e.date === date);
    const name = `${line.firstName} ${line.lastName}`;
    const written = {
      ...(known ?? entry(`new-${studentId}`, studentId, name, { date })),
      ...changes,
    };
    stored = [...stored.filter((e) => e !== known), written];
    return written;
  }

  return installFakeApi({
    'GET /api/classes': ({ query }) =>
      json(200, { items: query.mine ? [CLASSES[1]] : CLASSES, total: 3 }),
    'GET /api/students/directory': () =>
      json(200, {
        items: ROLL.map((l) => ({ ...l, id: l.studentId, classId: 'c1', className: 'PS' })),
        total: ROLL.length,
      }),
    'GET /api/attendance/sheet': ({ query }) =>
      json(200, { ...query, className: 'Petite section', lastSaved: null, lines: ROLL }),
    [LIST]: ({ query }) => {
      const found = matching(query);
      const size = Number(query.pageSize);
      const start = (Number(query.page) - 1) * size;
      return json(200, { items: found.slice(start, start + size), total: found.length });
    },
    [ADD]: ({ body }) => {
      const { studentId, date, ...changes } = body as Entry;
      return json(201, write(studentId, date, changes));
    },
    'PATCH /api/journal/e1': ({ body }) =>
      json(200, write('s1', AZIZ.date, body as Partial<Entry>)),
    'DELETE /api/journal/e1': () => {
      stored = stored.filter((e) => e.id !== 'e1');
      return new Response(null, { status: 204 });
    },
    [GROUP]: ({ body }) => {
      const { date, entries: sent } = body as { date: string; entries: Entry[] };
      const items = sent.map(({ studentId, ...changes }) => write(studentId, date, changes));
      return json(200, { items, total: items.length });
    },
    ...others,
  });
}

async function openJournal(user: AuthUser = TEACHER): Promise<Screen> {
  await openSession(sessionOf(user, 'current'));
  return render(
    <WithQueries>
      <SchoolLifeScreen />
    </WithQueries>,
  );
}

const bodyOf = (call: ApiCall | undefined) => call?.body;

/** The answers proposed under a field or for a child, among which one is chosen. */
const isChosen = (screen: Screen, name: string) =>
  (screen.byRole('radio', name).props.accessibilityState as { checked: boolean }).checked;

beforeEach(() => useFakeClock(NOW));

afterEach(async () => {
  await endSession(null);
  await i18n.changeLanguage('fr');
  jest.useRealTimers();
});

describe('the screen', () => {
  it.each([
    ['a teacher', TEACHER],
    ['a parent', PARENT],
  ])('is called as its tab is for %s: « Journal »', async (_who, user) => {
    openSchool([AZIZ]);

    const screen = await openJournal(user);

    expect(screen.allByRole('header', 'Journal')).toHaveLength(1);
    expect(screen.shows('Vie scolaire')).toBe(false);
  });

  it('tells a parent the day of their child in whole words, without an emoji', async () => {
    openSchool([{ ...AZIZ, nap: 'Plus de 2 h' }]);

    const screen = await openJournal(PARENT);

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'A tout mangé',
        'A dormi plus de 2 h',
        'Joyeux',
        'Une belle journée.',
      ]),
    );
    expect(screen.texts().filter((text) => /\p{Extended_Pictographic}/u.test(text))).toEqual([]);
  });
});

describe('the journal of the staff', () => {
  it('opens on today at the school, for the class of the teacher', async () => {
    const api = openSchool([AZIZ, entry('old', 's3', 'Chedi Chaouch', { date: '2026-10-14' })]);

    const screen = await openJournal();

    expect(api.callsTo(LIST)[0]?.query).toMatchObject({ date: TODAY, classId: 'c1' });
    expect(screen.allByRole('button', 'Classe. Petite section')).toHaveLength(1);
    expect(screen.shows('Jeudi 15 octobre 2026')).toBe(true);
    expect(screen.shows('Aziz Ayari')).toBe(true);
    expect(screen.shows('Chedi Chaouch')).toBe(false);
  });

  it('goes from day to day, and from an empty day to the last one written', async () => {
    openSchool([{ ...AZIZ, date: '2026-10-13' }]);
    const screen = await openJournal();

    expect(screen.shows("Rien n'est noté pour le jeudi 15 octobre 2026")).toBe(true);
    await screen.press('Jour précédent');
    expect(screen.field('Date').props.value).toBe('2026-10-14');

    await screen.press('Voir le mardi 13 octobre 2026');
    expect(screen.field('Date').props.value).toBe('2026-10-13');
    expect(screen.shows('Une belle journée.')).toBe(true);
  });

  it('corrects an entry, and sends only what changed', async () => {
    const api = openSchool([AZIZ]);
    const screen = await openJournal();

    await screen.press('Modifier : Aziz Ayari');
    expect(screen.field('Mot du jour').props.value).toBe('Une belle journée.');
    await screen.press('Sieste : 1 h', 'radio');
    await screen.type('Mot du jour', '');
    await screen.press('Enregistrer');

    expect(bodyOf(api.callsTo('PATCH /api/journal/e1')[0])).toEqual({
      nap: '1 h',
      generalNote: null,
    });
    expect(screen.shows('Une belle journée.')).toBe(false);
    expect(screen.shows('1 h')).toBe(true);
  });

  it('shows a usual answer in the language of the reader, and stores the same for everybody', async () => {
    const api = openSchool([AZIZ]);
    await i18n.changeLanguage('ar');
    const screen = await openJournal();

    await screen.press('تعديل: Aziz Ayari');
    expect(screen.field('الأكل').props.value).toBe('أكل كل شيء');
    await screen.press('القيلولة: ساعتان', 'radio');
    expect(screen.field('القيلولة').props.value).toBe('ساعتان');
    await screen.type('الأكل', 'النصف');
    await screen.press('حفظ');

    expect(bodyOf(api.callsTo('PATCH /api/journal/e1')[0])).toEqual({
      meals: 'La moitié',
      nap: '2 h',
    });
  });

  it('completes the entry that the chosen child already has that day', async () => {
    const api = openSchool([AZIZ]);
    const screen = await openJournal();

    await screen.press('Ajouter une entrée');
    await screen.press('Élève. Choisir un élève…');
    await screen.press('Ayari Aziz', 'radio');

    expect(screen.shows('Aziz Ayari a déjà une entrée ce jour-là : vous la complétez.')).toBe(true);
    expect(isChosen(screen, 'Repas : Tout mangé')).toBe(true);

    await screen.press('Sieste : 2 h', 'radio');
    await screen.press('Enregistrer');
    expect(bodyOf(api.callsTo('PATCH /api/journal/e1')[0])).toEqual({ nap: '2 h' });
    expect(api.callsTo(ADD)).toEqual([]);
  });

  it('says that an entry is not saved, why, and keeps what was typed', async () => {
    let isDown = true;
    openSchool([], {
      [ADD]: () => (isDown ? json(503, UNAVAILABLE) : json(201, { ...AZIZ })),
    });
    const screen = await openJournal();
    await screen.press('Ajouter une entrée');
    await screen.press('Élève. Choisir un élève…');
    await screen.press('Ayari Aziz', 'radio');
    await screen.type('Mot du jour', 'A bien joué.');

    await screen.press('Enregistrer');
    expect(screen.shows("L'entrée n'est pas enregistrée. Klasso est très sollicité")).toBe(true);
    expect(screen.field('Mot du jour').props.value).toBe('A bien joué.');

    isDown = false;
    await screen.press('Enregistrer');
    expect(screen.shows("L'entrée n'est pas enregistrée.")).toBe(false);
  });

  it('removes an entry once it is confirmed', async () => {
    const api = openSchool([AZIZ]);
    const screen = await openJournal();

    await screen.press('Supprimer : Aziz Ayari');
    expect(api.callsTo('DELETE /api/journal/e1')).toEqual([]);

    await screen.press('Supprimer');
    expect(api.callsTo('DELETE /api/journal/e1')).toHaveLength(1);
    expect(screen.shows('Une belle journée.')).toBe(false);
  });
});

describe('the journal of a whole class', () => {
  it('fills what is empty, leaves what is written and the absent ones alone', async () => {
    const api = openSchool([{ ...AZIZ, meals: 'Un peu' }]);
    const screen = await openJournal();

    await screen.press('Remplir pour la classe');
    expect(screen.shows('1 enfant sur 3 a une entrée.')).toBe(true);
    await screen.press('Repas : toute la classe : Tout mangé', 'radio');
    await screen.press('Sieste : toute la classe : 1 h 30', 'radio');
    await screen.press('Remplir les cases vides');

    expect(screen.shows('2 enfants sur 3 ont une entrée.')).toBe(true);
    expect(screen.shows('3 modifications ne sont pas enregistrées.')).toBe(true);
    await screen.press('Enregistrer le journal');

    expect(bodyOf(api.callsTo(GROUP)[0])).toEqual({
      classId: 'c1',
      date: TODAY,
      entries: [
        { studentId: 's1', nap: '1 h 30' },
        { studentId: 's3', meals: 'Tout mangé', nap: '1 h 30' },
      ],
    });
    expect(screen.shows('Chedi Chaouch')).toBe(true);
    expect(screen.allByRole('button', 'Enregistrer le journal')).toEqual([]);
  });

  it('takes one answer per child, and gives it back when tapped again', async () => {
    const api = openSchool([AZIZ]);
    const screen = await openJournal();
    await screen.press('Remplir pour la classe');

    await screen.press('Chedi Chaouch. Rien de noté');
    await screen.press('Humeur : Chedi Chaouch : Fatigué', 'radio');
    await screen.press('Repas : Chedi Chaouch : La moitié', 'radio');
    await screen.press('Repas : Chedi Chaouch : La moitié', 'radio');
    await screen.type('Activités : Chedi Chaouch', 'Jeux d’eau');
    await screen.press('Enregistrer le journal');

    expect(bodyOf(api.callsTo(GROUP)[0])).toMatchObject({
      entries: [{ studentId: 's3', mood: 'TIRED', activitiesNote: 'Jeux d’eau' }],
    });
  });

  it('keeps everything when saving fails, and asks before closing', async () => {
    openSchool([], { [GROUP]: () => json(503, UNAVAILABLE) });
    const screen = await openJournal();
    await screen.press('Remplir pour la classe');
    await screen.press('Chedi Chaouch. Rien de noté');
    await screen.press('Repas : Chedi Chaouch : Un peu', 'radio');

    await screen.press('Enregistrer le journal');
    expect(screen.shows("Le journal n'est pas enregistré. Klasso est très sollicité")).toBe(true);

    await screen.press('Fermer');
    await screen.press('Rester');
    expect(isChosen(screen, 'Repas : Chedi Chaouch : Un peu')).toBe(true);

    await screen.press('Fermer');
    await screen.press('Fermer sans enregistrer');
    expect(screen.shows("Le journal n'est pas enregistré.")).toBe(false);
    expect(screen.shows("Rien n'est noté")).toBe(true);
  });

  it('cannot be filled in when the class cannot be loaded, and offers to try again', async () => {
    let isDown = true;
    openSchool([], {
      'GET /api/attendance/sheet': ({ query }) =>
        isDown ? json(403, {}) : json(200, { ...query, lastSaved: null, lines: ROLL }),
    });
    const screen = await openJournal();
    await screen.press('Remplir pour la classe');

    expect(screen.allByRole('button', 'Remplir les cases vides')).toEqual([]);

    isDown = false;
    await screen.press('Réessayer');
    expect(screen.allByRole('button', 'Aziz Ayari. Rien de noté')).toHaveLength(1);
  });
});

describe('the journal of a family', () => {
  const day = (number: number) =>
    entry(`d${number}`, 's1', 'Aziz Ayari', {
      date: `2026-09-${String(number).padStart(2, '0')}`,
      generalNote: `Mot du ${number}`,
    });

  it('shows the days of the children, with their photo, and nothing to write', async () => {
    openSchool([AZIZ, { ...AZIZ, id: 'e0', date: '2026-10-13', generalNote: 'Avant-hier.' }]);

    const screen = await openJournal(PARENT);

    expect(screen.shows('Jeudi 15 octobre 2026')).toBe(true);
    expect(screen.shows('Mardi 13 octobre 2026')).toBe(true);
    const photos = screen.allByRole('image', 'Photo du jour : Aziz Ayari, jeudi 15 octobre 2026');
    expect(photos).toHaveLength(1);
    expect(screen.texts()).toEqual(expect.arrayContaining(['Peinture', 'Deux fois']));
    expect(screen.allByRole('button')).toEqual([]);
  });

  it('brings the older days on request', async () => {
    openSchool(Array.from({ length: 25 }, (_, i) => day(i + 1)));
    const screen = await openJournal(PARENT);
    expect(screen.shows('Mot du 25')).toBe(true);
    expect(screen.shows('Mot du 5')).toBe(false);

    await screen.press('Voir les jours précédents');

    expect(screen.shows('Mot du 5')).toBe(true);
    expect(screen.allByRole('button', 'Voir les jours précédents')).toEqual([]);
  });
});
