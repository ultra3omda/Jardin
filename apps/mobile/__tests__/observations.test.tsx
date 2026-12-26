/** Observations on a phone: written and shared by the staff, read by the parents. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Ionicons } from '@expo/vector-icons';
import { semantic } from '@klasso/ui-mobile';
import type { ReactElement } from 'react';
import { Linking, StyleSheet, type TextStyle } from 'react-native';

import ManageObservationsScreen from '@/app/(app)/manage/observations';
import ParentObservationsScreen from '@/app/(app)/parent/observations';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const READ = 'GET /api/observations/feed';
const WRITE = 'POST /api/observations';
const CHANGE = 'PATCH /api/observations/o1';
const REMOVE = 'DELETE /api/observations/o1';

const UNAVAILABLE = { code: 'TEMPORARILY_UNAVAILABLE' };

/** Half past midnight on Thursday 15 October in Tunis; still Wednesday in London. */
const NOW = '2026-10-14T23:30:00.000Z';

const observation = (id: string, title: string, rest: object = {}) => ({
  id,
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  authorId: TEACHER.id,
  authorName: 'Amel Trabelsi',
  category: 'COGNITIF',
  title,
  content: 'Elle les nomme toutes.',
  observedAt: NOW,
  visibleToParent: true,
  batchId: null,
  media: [],
  canChange: false,
  ...rest,
});

const COLOURS = observation('o1', 'Reconnaît les couleurs');

const PUPILS = [
  { id: 's1', firstName: 'Lina', lastName: 'Ben Ali', classId: 'c1', className: 'PS A' },
  { id: 's2', firstName: 'Adam', lastName: 'Zouari', classId: 'c1', className: 'PS A' },
];

type Handlers = Parameters<typeof installFakeApi>[0];

/** A school that remembers what is written, changed and removed. */
function openSchool(observations: object[], others: Handlers = {}): FakeApi {
  let stored = observations;
  return installFakeApi({
    'GET /api/students/directory': () => json(200, { items: PUPILS, total: PUPILS.length }),
    [READ]: ({ query }) => {
      const size = Number(query.pageSize);
      const start = (Number(query.page) - 1) * size;
      return json(200, { items: stored.slice(start, start + size), total: stored.length });
    },
    [WRITE]: ({ body }) => {
      const written = observation('new', '', { canChange: true, ...(body as object) });
      stored = [written, ...stored];
      return json(201, written);
    },
    [CHANGE]: ({ body }) => {
      stored = stored.map((one) => ({ ...one, ...(body as object) }));
      return json(200, stored[0]);
    },
    [REMOVE]: () => {
      stored = [];
      return json(200, COLOURS);
    },
    ...others,
  });
}

async function open(screen: ReactElement, user: AuthUser): Promise<Screen> {
  await openSession(sessionOf(user, 'current'));
  return render(<WithQueries>{screen}</WithQueries>);
}

beforeEach(() => useFakeClock(Date.parse(NOW)));

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Each domain of the school, the word a reader of French sees and the drawing next to it. */
const DOMAINS = [
  ['LANGAGE', 'Langage', 'chatbubble-outline'],
  ['MOTRICITE', 'Motricité', 'walk-outline'],
  ['SOCIAL', 'Social', 'people-outline'],
  ['AUTONOMIE', 'Autonomie', 'hand-left-outline'],
  ['COGNITIF', 'Cognitif', 'bulb-outline'],
  ['ARTISTIQUE', 'Artistique', 'color-palette-outline'],
  ['AUTRE', 'Autre', 'eye-outline'],
] as const;

const drawings = (screen: Screen) =>
  screen.root.findAll(({ type }) => type === Ionicons).map(({ props }) => props.name as string);

/** The colour a word is written in. */
function inkOf(screen: Screen, word: string): string | undefined {
  const [text] = screen.root.findAll(
    (node) => (node.type as unknown) === 'Text' && node.props.children === word,
  );
  return StyleSheet.flatten<TextStyle>(text?.props.style as TextStyle).color as string | undefined;
}

describe('the observations a parent reads', () => {
  it('name each domain in words, with a drawing, and give none a colour of its own', async () => {
    openSchool(
      DOMAINS.map(([category], index) =>
        observation(`d${index}`, `Progrès ${index}`, { category }),
      ),
    );

    const screen = await open(<ParentObservationsScreen />, PARENT);

    expect(screen.texts()).toEqual(expect.arrayContaining(DOMAINS.map(([, word]) => word)));
    expect(drawings(screen)).toEqual(DOMAINS.map(([, , drawing]) => drawing));
    expect(DOMAINS.map(([, word]) => inkOf(screen, word))).toEqual(
      DOMAINS.map(() => semantic.textMuted),
    );
  });

  it('tell which child, the whole text, when it was at the school, and who wrote it', async () => {
    const content = Array.from({ length: 12 }, (_, i) => `Ligne ${i}`).join('\n');
    const api = openSchool([{ ...COLOURS, content }]);

    const screen = await open(<ParentObservationsScreen />, PARENT);

    expect(screen.shows('Lina Ben Ali')).toBe(true);
    expect(screen.shows('Cognitif')).toBe(true);
    expect(screen.shows('jeudi 15 octobre 2026 à 00:30 · Amel Trabelsi')).toBe(true);
    const [text] = screen.root.findAll(
      (node) => (node.type as unknown) === 'Text' && node.props.children === content,
    );
    expect(text?.props.numberOfLines).toBeUndefined();
    expect(screen.allByRole('button')).toEqual([]);
    expect(api.calls).toHaveLength(1);
  });

  it('open their photos and films, but never an address that is not one of a site', async () => {
    const media = [
      { id: 'm1', kind: 'PHOTO', url: 'https://assets.example.test/colours.jpg' },
      { id: 'm2', kind: 'PHOTO', url: 'javascript:alert(1)' },
      { id: 'm3', kind: 'VIDEO', url: 'https://assets.example.test/colours.mp4' },
    ];
    openSchool([{ ...COLOURS, media }]);
    const opening = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await open(<ParentObservationsScreen />, PARENT);

    await screen.press('Photo 1 : Reconnaît les couleurs', 'link');
    await screen.press('Film 2 : Reconnaît les couleurs', 'link');

    expect(screen.allByRole('link')).toHaveLength(2);
    expect(opening.mock.calls).toEqual([[media[0]?.url], [media[2]?.url]]);
  });

  it('come by pages', async () => {
    openSchool(Array.from({ length: 21 }, (_, i) => observation(`o${i}`, `Progrès ${i}`)));
    const screen = await open(<ParentObservationsScreen />, PARENT);
    expect(screen.shows('20 sur 21')).toBe(true);
    expect(screen.shows('Progrès 20')).toBe(false);

    await screen.press('Voir les observations précédentes');

    expect(screen.shows('Progrès 20')).toBe(true);
  });

  it('can be asked for again when they could not be loaded', async () => {
    let isDown = true;
    openSchool([], {
      [READ]: () => (isDown ? json(403, {}) : json(200, { items: [COLOURS], total: 1 })),
    });
    const screen = await open(<ParentObservationsScreen />, PARENT);
    expect(screen.shows('Impossible de charger les observations.')).toBe(true);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows('Reconnaît les couleurs')).toBe(true);
  });
});

describe('writing an observation', () => {
  async function fill(screen: Screen) {
    await screen.press('Élève. Choisir un élève…');
    await screen.press('Ben Ali Lina', 'radio');
    await screen.type('Titre', ' Compte jusqu’à dix ');
    await screen.type('Observation', 'Sans se tromper.');
  }

  const WRITTEN = {
    studentId: 's1',
    category: 'LANGAGE',
    title: 'Compte jusqu’à dix',
    content: 'Sans se tromper.',
    visibleToParent: true,
    observedAt: expect.stringMatching(/^2026-10-14T23:30:00\./) as string,
  };

  it('says that it is saved, shows it, and is ready for the next one', async () => {
    const api = openSchool([]);
    const screen = await open(<ManageObservationsScreen />, TEACHER);
    expect(screen.shows('Aucune observation')).toBe(true);
    await fill(screen);

    await screen.press('Créer');

    expect(api.callsTo(WRITE).map(({ body }) => body)).toEqual([WRITTEN]);
    expect(screen.shows('Observation créée.')).toBe(true);
    expect(screen.allByRole('header', 'Compte jusqu’à dix')).toHaveLength(1);
    expect(screen.field('Titre').props.value).toBe('');
    expect(screen.allByRole('button', 'Élève. Choisir un élève…')).toHaveLength(1);
  });

  it('writes it once, even when the button is pressed twice in a row', async () => {
    const api = openSchool([]);
    const screen = await open(<ManageObservationsScreen />, TEACHER);
    await fill(screen);

    await pressTwice(screen, 'Créer');

    expect(api.callsTo(WRITE)).toHaveLength(1);
  });

  it('can be kept for the staff', async () => {
    const api = openSchool([]);
    const screen = await open(<ManageObservationsScreen />, TEACHER);
    await fill(screen);

    await screen.press('Visible par les parents', 'checkbox');
    expect(screen.byRole('checkbox').props.accessibilityState).toMatchObject({ checked: false });
    await screen.press('Créer');

    expect(api.callsTo(WRITE)[0]?.body).toEqual({ ...WRITTEN, visibleToParent: false });
    expect(screen.shows("Réservée à l'équipe")).toBe(true);
  });

  it('keeps what was typed when it is not saved, and sends the same one again', async () => {
    let isDown = true;
    const api = openSchool([], {
      [WRITE]: ({ body }) => (isDown ? json(503, UNAVAILABLE) : json(201, body as object)),
    });
    const screen = await open(<ManageObservationsScreen />, TEACHER);
    await fill(screen);
    await screen.press('Créer');
    expect(screen.shows("L'observation n'est pas enregistrée. Klasso est très sollicité")).toBe(
      true,
    );
    expect(screen.field('Observation').props.value).toBe('Sans se tromper.');

    // The first one may have been stored all the same: its moment tells the API so.
    isDown = false;
    await screen.wait(60_000);
    await screen.press('Créer');

    const [first, second] = api.callsTo(WRITE).map(({ body }) => body);
    expect(first).toEqual(WRITTEN);
    expect(second).toEqual(first);
    expect(screen.shows('Observation créée.')).toBe(true);
  });

  it('keeps the moment of the first of two presses, for when it is sent again', async () => {
    const api = openSchool([], { [WRITE]: () => json(503, UNAVAILABLE) });
    const screen = await open(<ManageObservationsScreen />, TEACHER);
    await fill(screen);
    // Each press reads the clock: the second one is a little later.
    const readClock = jest.spyOn(Date.prototype, 'toISOString');
    readClock.mockReturnValueOnce('2026-10-14T23:30:00.100Z');
    readClock.mockReturnValueOnce('2026-10-14T23:30:00.200Z');
    await pressTwice(screen, 'Créer');
    readClock.mockRestore();
    await screen.press('Créer');

    const moments = api.callsTo(WRITE).map(({ body }) => (body as typeof WRITTEN).observedAt);
    expect(moments).toEqual(['2026-10-14T23:30:00.100Z', '2026-10-14T23:30:00.100Z']);
  });

  it('names what is missing', async () => {
    const api = openSchool([]);
    const screen = await open(<ManageObservationsScreen />, TEACHER);
    await screen.type('Titre', '   ');

    await screen.press('Créer');

    expect(screen.texts()).toEqual(
      expect.arrayContaining(['Élève requis', 'Titre requis', 'Texte requis']),
    );
    expect(api.callsTo(WRITE)).toEqual([]);
  });
});

describe('the observations the staff reads', () => {
  const MINE = { ...COLOURS, canChange: true };

  it('say in a status, a shape and a word, whether the parents can read them', async () => {
    openSchool([COLOURS, observation('o2', 'Compte les perles', { visibleToParent: false })]);

    const screen = await open(<ManageObservationsScreen />, TEACHER);

    expect(screen.allByRole('text', 'Visible par les parents')).toHaveLength(1);
    expect(screen.allByRole('text', "Réservée à l'équipe")).toHaveLength(1);
    expect(drawings(screen)).toEqual(
      expect.arrayContaining(['checkmark-outline', 'remove-outline']),
    );
  });

  it('are changed by their author only', async () => {
    openSchool([COLOURS]);
    const screen = await open(<ManageObservationsScreen />, TEACHER);

    expect(screen.shows('Visible par les parents')).toBe(true);
    expect(screen.allByRole('button', 'Masquer aux parents : Reconnaît les couleurs')).toEqual([]);
    expect(screen.allByRole('button', 'Supprimer : Reconnaît les couleurs')).toEqual([]);
  });

  it('are shown to the parents, who are told, once it is confirmed', async () => {
    const api = openSchool([{ ...MINE, visibleToParent: false }]);
    const screen = await open(<ManageObservationsScreen />, TEACHER);

    await screen.press('Rendre visible aux parents : Reconnaît les couleurs');
    expect(screen.shows('sur Lina Ben Ali : ses parents sont prévenus tout de suite')).toBe(true);
    expect(api.callsTo(CHANGE)).toEqual([]);
    await screen.press('Rendre visible');

    expect(api.callsTo(CHANGE)[0]?.body).toEqual({ visibleToParent: true });
    expect(screen.shows("Réservée à l'équipe")).toBe(false);

    await screen.press('Masquer aux parents : Reconnaît les couleurs');
    await screen.press('Masquer');
    expect(api.callsTo(CHANGE)[1]?.body).toEqual({ visibleToParent: false });
    expect(screen.shows("Réservée à l'équipe")).toBe(true);
  });

  it('disappear once it is confirmed, and stay when that failed', async () => {
    let isDown = true;
    const api = openSchool([MINE], {
      [REMOVE]: () => (isDown ? json(503, UNAVAILABLE) : json(200, COLOURS)),
    });
    const screen = await open(<ManageObservationsScreen />, TEACHER);

    await screen.press('Supprimer : Reconnaît les couleurs');
    await screen.press('Supprimer');
    expect(screen.shows("L'observation n'est pas supprimée. Klasso est très sollicité")).toBe(true);

    isDown = false;
    await screen.press('Supprimer');
    expect(api.callsTo(REMOVE)).toHaveLength(2);
    expect(screen.allByRole('button', 'Supprimer')).toEqual([]);
  });

  it('are only read by someone who does not teach', async () => {
    openSchool([COLOURS]);
    const screen = await open(<ManageObservationsScreen />, { ...TEACHER, role: 'STAFF' });

    expect(screen.shows('Reconnaît les couleurs')).toBe(true);
    expect(screen.allByRole('button')).toEqual([]);
  });
});
