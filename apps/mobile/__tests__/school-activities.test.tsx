/** The activities of the school, as the staff records them and as parents read them on a phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { Ionicons } from '@expo/vector-icons';
import { semantic } from '@klasso/ui-mobile';
import type { ReactElement } from 'react';
import { StyleSheet, type TextStyle } from 'react-native';

import SchoolLifeScreen from '@/app/(app)/life';
import ManageActivitiesScreen from '@/app/(app)/manage/activities';
import ParentActivitiesScreen from '@/app/(app)/parent/activities';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const LIST = 'GET /api/activities';
const ADD = 'POST /api/activities';
const FILL = 'POST /api/activities/new/participations/fill-from-attendance';

const UNAVAILABLE = { code: 'TEMPORARILY_UNAVAILABLE' };

/** Twenty to eleven in the morning in Tunis. */
const NOW = Date.parse('2026-10-15T09:40:00.000Z');

const ADMIN: AuthUser = { ...TEACHER, id: 'admin', role: 'SCHOOL_ADMIN' };

const REPORT = {
  title: 'Une belle sortie',
  summary: 'Les enfants ont vu les lions.',
  photoUrls: ['https://assets.klasso.test/activity-reports/t1/a1/photo.jpg'],
  visibleToParent: true,
  generatedAt: '2026-10-14T15:00:00.000Z',
};

const activity = (id: string, name: string, rest: object = {}) => ({
  id,
  name,
  description: null,
  category: 'OUTING',
  scheduledAt: null,
  durationMin: null,
  location: null,
  responsibleUserId: null,
  responsibleName: null,
  classId: null,
  className: null,
  participantCount: 0,
  report: null,
  createdAt: '',
  updatedAt: '',
  ...rest,
});

/** On Wednesday 14 October 2026, at half past two in the afternoon in Tunisia. */
const ZOO = activity('a1', 'Sortie au zoo', {
  scheduledAt: '2026-10-14T13:30:00.000Z',
  durationMin: 90,
  classId: 'c1',
  className: 'Petite section',
  participantCount: 12,
});

const CLASSES = [
  { id: 'c2', name: 'Moyenne section', level: 'MS', schoolYear: '2026-2027' },
  { id: 'c1', name: 'Petite section', level: 'PS', schoolYear: '2026-2027' },
];

type Handlers = Parameters<typeof installFakeApi>[0];

/** A school that remembers the activities that are added and removed. */
function openSchool(activities: object[], others: Handlers = {}): FakeApi {
  let stored = activities;
  return installFakeApi({
    'GET /api/classes': ({ query }) =>
      json(200, { items: query.mine ? [CLASSES[1]] : CLASSES, total: 2 }),
    [LIST]: ({ query }) => {
      const size = Number(query.pageSize);
      const start = (Number(query.page) - 1) * size;
      return json(200, { items: stored.slice(start, start + size), total: stored.length });
    },
    [ADD]: ({ body }) => {
      const { classId, ...said } = body as { classId?: string; name: string };
      const className = CLASSES.find(({ id }) => id === classId)?.name ?? null;
      const added = activity('new', said.name, { ...said, classId: classId ?? null, className });
      stored = [added, ...stored];
      return json(201, added);
    },
    [FILL]: () => json(201, { items: [], total: 12, present: 10, late: 2, added: 12 }),
    'DELETE /api/activities/a1': () => {
      stored = stored.filter((a) => a !== ZOO);
      return new Response(null, { status: 204 });
    },
    ...others,
  });
}

async function open(screen: ReactElement, user: AuthUser): Promise<Screen> {
  await openSession(sessionOf(user, 'current'));
  return render(<WithQueries>{screen}</WithQueries>);
}

async function openActivities(user: AuthUser = TEACHER): Promise<Screen> {
  const screen = await open(<SchoolLifeScreen />, user);
  await screen.press('Activités', 'tab');
  return screen;
}

beforeEach(() => useFakeClock(NOW));

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('recording an activity', () => {
  it('is for the staff only', async () => {
    openSchool([ZOO], { 'GET /api/journal': () => json(200, { items: [], total: 0 }) });
    const screen = await openActivities(PARENT);

    expect(screen.shows('Sortie au zoo')).toBe(true);
    expect(screen.allByRole('button', 'Nouvelle activité')).toEqual([]);
    expect(screen.allByRole('button', 'Supprimer : Sortie au zoo')).toEqual([]);
  });

  it('starts from now at the school, for the class of the teacher', async () => {
    const api = openSchool([]);
    const screen = await openActivities();

    await screen.press('Nouvelle activité');
    expect(screen.field('Date').props.value).toBe('2026-10-15');
    expect(screen.field('Heure').props.value).toBe('10:30');
    await screen.type('Nom', 'Atelier peinture');
    await screen.type('Durée (minutes)', '45');
    await screen.press('Créer');

    expect(api.callsTo(ADD)[0]?.body).toEqual({
      name: 'Atelier peinture',
      category: 'ART',
      scheduledAt: '2026-10-15T09:30:00.000Z',
      durationMin: 45,
      classId: 'c1',
    });
    expect(screen.shows('Atelier peinture')).toBe(true);
  });

  it('then adds the pupils who came, and says how many were late', async () => {
    const api = openSchool([]);
    const screen = await openActivities();
    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Atelier peinture');
    await screen.press('Créer');

    expect(screen.field("Jour de l'appel").props.value).toBe('2026-10-15');
    await screen.press('Inscrire les présents');

    expect(api.callsTo(FILL)[0]?.query).toEqual({ date: '2026-10-15' });
    expect(screen.shows('Inscription faite : 12 élèves, dont 2 en retard.')).toBe(true);
    await screen.press('Terminé');
    expect(screen.allByRole('button', 'Terminé')).toEqual([]);
  });

  it('says when the roll was not called that day', async () => {
    const refusal = { code: 'ROLL_CALL_NOT_TAKEN', date: '2026-10-15' };
    openSchool([], { [FILL]: () => json(400, refusal) });
    const screen = await openActivities();
    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Atelier peinture');
    await screen.press('Créer');

    await screen.press('Inscrire les présents');

    expect(screen.shows("L'appel du 15 octobre 2026 n'a pas été fait pour cette classe.")).toBe(
      true,
    );
    expect(screen.shows('Inscription faite')).toBe(false);
  });

  it('works without a date', async () => {
    const api = openSchool([]);
    const screen = await openActivities();
    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Chorale');
    await screen.type('Date', '');
    await screen.press('Créer');

    expect(api.callsTo(ADD)[0]?.body).toEqual({
      name: 'Chorale',
      category: 'ART',
      classId: 'c1',
    });
  });

  it('is created once, even when the button is pressed twice in a row', async () => {
    const api = openSchool([]);
    const screen = await openActivities();
    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Chorale');
    await pressTwice(screen, 'Créer');

    expect(api.callsTo(ADD)).toHaveLength(1);
  });

  it('reads the hour as people write it, and refuses one that does not exist', async () => {
    const api = openSchool([]);
    const screen = await openActivities();
    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Cirque');
    await screen.type('Heure', '25:00');
    await screen.press('Créer');

    expect(screen.shows("Écrivez l'heure ainsi : 14:30")).toBe(true);
    expect(api.callsTo(ADD)).toEqual([]);

    await screen.type('Heure', '9h05');
    await screen.press('Créer');
    expect(api.callsTo(ADD)[0]?.body).toMatchObject({ scheduledAt: '2026-10-15T08:05:00.000Z' });
  });

  it('keeps what was typed when it is not saved, and says why', async () => {
    openSchool([], { [ADD]: () => json(503, UNAVAILABLE) });
    const screen = await openActivities();
    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Cirque');
    await screen.press('Créer');

    expect(screen.shows("L'activité n'est pas enregistrée. Klasso est très sollicité")).toBe(true);
    expect(screen.field('Nom').props.value).toBe('Cirque');
  });

  it('is offered to the direction from the management screen too', async () => {
    const api = openSchool([ZOO]);
    const screen = await open(<ManageActivitiesScreen />, ADMIN);

    await screen.press('Nouvelle activité');
    await screen.type('Nom', 'Kermesse');
    await screen.press('Créer');

    // The direction has no class of its own: none is proposed.
    expect(api.callsTo(ADD)[0]?.body).toEqual({
      name: 'Kermesse',
      category: 'ART',
      scheduledAt: '2026-10-15T09:30:00.000Z',
    });
  });

  it('is removed once it is confirmed', async () => {
    const api = openSchool([ZOO]);
    const screen = await open(<ManageActivitiesScreen />, ADMIN);

    await screen.press('Supprimer : Sortie au zoo');
    expect(api.callsTo('DELETE /api/activities/a1')).toEqual([]);

    await screen.press('Supprimer');
    expect(api.callsTo('DELETE /api/activities/a1')).toHaveLength(1);
    expect(screen.shows('Sortie au zoo')).toBe(false);
  });

  it('is removed by one request, even when the button is pressed twice in a row', async () => {
    const api = openSchool([ZOO]);
    const screen = await open(<ManageActivitiesScreen />, ADMIN);
    await screen.press('Supprimer : Sortie au zoo');

    await pressTwice(screen, 'Supprimer');

    expect(api.callsTo('DELETE /api/activities/a1')).toHaveLength(1);
  });
});

/** Each kind of activity, the word a reader of French sees and the drawing next to it. */
const KINDS = [
  ['ART', 'Arts plastiques', 'color-palette-outline'],
  ['MUSIC', 'Musique', 'musical-notes-outline'],
  ['SPORT', 'Sport', 'football-outline'],
  ['OUTING', 'Sortie', 'bus-outline'],
  ['OTHER', 'Autre', 'sparkles-outline'],
] as const;

/** The colour a word is written in. */
function inkOf(screen: Screen, word: string): string | undefined {
  const [text] = screen.root.findAll(
    (node) => (node.type as unknown) === 'Text' && node.props.children === word,
  );
  return StyleSheet.flatten<TextStyle>(text?.props.style as TextStyle).color as string | undefined;
}

describe('the activities a parent reads', () => {
  it('name each kind in words, with a drawing, and give none a colour of its own', async () => {
    openSchool(
      KINDS.map(([category], index) => activity(`k${index}`, `Atelier ${index}`, { category })),
    );

    const screen = await open(<ParentActivitiesScreen />, PARENT);

    expect(screen.texts()).toEqual(expect.arrayContaining(KINDS.map(([, word]) => word)));
    expect(
      screen.root.findAll(({ type }) => type === Ionicons).map(({ props }) => props.name as string),
    ).toEqual(KINDS.map(([, , drawing]) => drawing));
    expect(KINDS.map(([, word]) => inkOf(screen, word))).toEqual(
      KINDS.map(() => semantic.textMuted),
    );
  });

  it('come with their reports, in one request whatever their number', async () => {
    const others = Array.from({ length: 49 }, (_, i) => activity(`b${i}`, `Atelier ${i}`));
    const api = openSchool([{ ...ZOO, report: REPORT }, ...others]);

    const screen = await open(<ParentActivitiesScreen />, PARENT);

    expect(screen.shows('mercredi 14 octobre 2026 à 14:30')).toBe(true);
    expect(screen.shows('Les enfants ont vu les lions.')).toBe(true);
    expect(screen.allByRole('button', 'Voir le rapport PDF : Sortie au zoo')).toHaveLength(1);
    expect(screen.allByRole('button', 'Voir le rapport PDF : Atelier 0')).toEqual([]);
    expect(api.calls).toHaveLength(1);

    expect(screen.shows('Atelier 48')).toBe(false);
    await screen.press('Voir les activités suivantes');
    await screen.press('Voir les activités suivantes');
    expect(screen.shows('Atelier 48')).toBe(true);
    expect(api.calls).toHaveLength(3);
  });

  it('stay on the screen when the following ones could not be loaded', async () => {
    let isDown = true;
    const all = Array.from({ length: 21 }, (_, i) => activity(`b${i}`, `Atelier ${i}`));
    openSchool([], {
      [LIST]: ({ query }) => {
        const [items, isLast] = query.page === '2' ? [all.slice(20), true] : [all.slice(0, 20)];
        return isLast && isDown ? json(403, {}) : json(200, { items, total: all.length });
      },
    });
    const screen = await open(<ParentActivitiesScreen />, PARENT);
    expect(screen.shows('20 sur 21')).toBe(true);

    await screen.press('Voir les activités suivantes');
    expect(screen.shows("La suite n'a pas pu être chargée.")).toBe(true);
    expect(screen.shows('Atelier 0')).toBe(true);

    isDown = false;
    await screen.press('Voir les activités suivantes');
    expect(screen.shows('Atelier 20')).toBe(true);
    expect(screen.allByRole('button', 'Voir les activités suivantes')).toEqual([]);
  });

  it('can be asked for again when they could not be loaded', async () => {
    let isDown = true;
    openSchool([], {
      [LIST]: () => (isDown ? json(403, {}) : json(200, { items: [ZOO], total: 1 })),
    });
    const screen = await open(<ParentActivitiesScreen />, PARENT);
    expect(screen.shows('Impossible de charger les activités.')).toBe(true);

    isDown = false;
    await screen.press('Réessayer');
    expect(screen.shows('Sortie au zoo')).toBe(true);
  });
});
