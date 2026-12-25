/** The school bus, as a parent reads it on their phone: the seat of each of their children. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { RefreshControl, ScrollView, StyleSheet, type TextStyle } from 'react-native';

import ParentTransportScreen from '@/app/(app)/parent/transport';
import type { MyChild } from '@/lib/api/parent';
import type { BusRoute, TransportAssignment } from '@/lib/api/transport';
import { refetchStaleQueries } from '@/lib/query-client';
import { json, networkDown } from '@/lib/test-utils/fake-api';
import { useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT } from '@/lib/test-utils/sessions';
import { backToFrench, listOf, openFor, type Routes } from './support/in-language';
import {
  ADAM,
  DRIVER_PHONE,
  EVENING_LINE,
  EVENING_SEAT,
  LINA,
  NORTH,
  seat,
} from './support/school-bus';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const CHILDREN = 'GET /api/students/my-children';
const SEATS = 'GET /api/transport-assignments';
const LINES = 'GET /api/bus-routes';

const NOW = Date.parse('2026-10-15T06:00:00.000Z');
/** Longer than an answer is good enough to be shown again. */
const TEN_MINUTES = 10 * 60_000;
/** Longer than the app goes on trying when nothing answers. */
const UNTIL_IT_GIVES_UP = 10_000;

const NOT_LOADED = 'Impossible de charger le transport.';

/** What the school wrote, which it may change while a parent reads. */
let school: { children: MyChild[]; seats: TransportAssignment[]; lines: BusRoute[] };

const ROUTES: Routes = {
  [CHILDREN]: () => json(200, school.children),
  [SEATS]: () => listOf(...school.seats),
  [LINES]: () => listOf(...school.lines),
};

const open = (routes = ROUTES, reader = {}): Promise<Screen> =>
  openFor({ language: 'fr', user: PARENT, ...reader }, <ParentTransportScreen />, routes);

async function pullDown(screen: Screen): Promise<void> {
  const { onRefresh } = screen.root.findByType(RefreshControl).props as { onRefresh: () => void };
  await screen.run(onRefresh);
}

function styleOf(screen: Screen, text: string): TextStyle {
  const [shown] = screen.root.findAll(
    ({ type, props }) => String(type) === 'Text' && props.children === text,
  );
  return StyleSheet.flatten(shown?.props.style as TextStyle);
}

beforeEach(() => {
  useFakeClock(NOW);
  school = { children: [LINA], seats: [seat()], lines: [NORTH] };
});
afterEach(backToFrench);

describe('a child who takes the bus', () => {
  it('has their line, their stop, its hours and its driver, in the order of the day', async () => {
    const screen = await open();

    expect(screen.texts()).toEqual([
      ...['Lina Ben Salah', 'CP-A'],
      ...['Ligne Nord', 'Aller-retour'],
      ...['Départ', '07:10'],
      ...['Arrêt', 'Place du marché'],
      ...['Heure de passage', '07:20'],
      ...['Retour', '15:45'],
      ...['Chauffeur', 'Nabil Gharbi'],
      ...['Immatriculation', '000 TU 0002'],
    ]);
  });

  // Nor does the website show it to them: a parent calls the school.
  it('does not come with the phone number of the driver', async () => {
    const screen = await open();

    expect(screen.shows(DRIVER_PHONE)).toBe(false);
    expect(screen.allByRole('link')).toEqual([]);
  });

  it.each([
    ['MORNING', 'Matin', ['Départ', 'Arrêt', 'Heure de passage']],
    ['EVENING', 'Soir', ['Arrêt', 'Retour']],
  ] as const)('only one way (%s) is not waited for the other way', async (way, name, facts) => {
    school.seats = [seat({ direction: way })];
    const screen = await open();

    const labels = ['Départ', 'Arrêt', 'Heure de passage', 'Retour'];
    expect(screen.texts()).toContain(name);
    expect(screen.texts().filter((text) => labels.includes(text))).toEqual(facts);
  });

  it('keeps the hours of a line that only runs in the evening', async () => {
    school.lines = [EVENING_LINE];
    school.seats = [EVENING_SEAT];
    const screen = await open();

    expect(screen.texts()).toEqual(expect.arrayContaining(['Départ', '16:30', 'Stade', '16:50']));
  });

  it('reads the morning first when another line brings them back', async () => {
    school.lines = [EVENING_LINE, NORTH];
    school.seats = [EVENING_SEAT, seat({ direction: 'MORNING' })];
    const screen = await open();

    const titles = screen.allByRole('header').map(({ children }) => children.join(''));
    expect(titles).toEqual(['Lina Ben Salah', 'Ligne Nord', 'Ligne du soir']);
  });

  it('is told that the line does not run any more', async () => {
    school.lines = [{ ...NORTH, status: 'INACTIVE' }];
    const screen = await open();

    expect(screen.texts()).toEqual(expect.arrayContaining(['Ligne Nord', 'Inactive']));
  });
});

describe('what the school has not written', () => {
  it('is said of a seat without a stop, whose hour nobody can tell', async () => {
    school.seats = [seat({ stopId: null, stopName: null })];
    const screen = await open();

    expect(screen.texts()).toEqual(expect.arrayContaining(['Arrêt', 'Aucun arrêt précis']));
    expect(screen.shows('Heure de passage')).toBe(false);
  });

  it('is said of the hours, at the stop and on the way back', async () => {
    school.lines = [{ ...NORTH, returnTime: null }];
    school.seats = [seat({ stopId: 'station', stopName: 'Gare' })];
    const screen = await open();

    const texts = screen.texts();
    expect(texts[texts.indexOf('Heure de passage') + 1]).toBe('Heure non indiquée');
    expect(texts[texts.indexOf('Retour') + 1]).toBe('Heure non indiquée');
  });

  it('is left out when it is the driver or the number plate', async () => {
    school.lines = [{ ...NORTH, driverName: null, vehiclePlate: null }];
    const screen = await open();

    expect(screen.shows('Chauffeur')).toBe(false);
    expect(screen.shows('Immatriculation')).toBe(false);
  });
});

describe('several children', () => {
  it('each have their own part, also the one who does not take the bus', async () => {
    school.children = [ADAM, LINA];
    const screen = await open();

    expect(screen.texts().slice(0, 4)).toEqual([
      'Adam Ben Salah',
      'Adam ne prend pas le transport scolaire.',
      'Lina Ben Salah',
      'CP-A',
    ]);
    expect(screen.shows('Lina ne prend pas')).toBe(false);
  });

  it('are none when the school has linked nobody to the account', async () => {
    school = { children: [], seats: [], lines: [NORTH] };
    const screen = await open();

    expect(screen.texts()).toEqual([
      'Aucun enfant rattaché à votre compte',
      "L'établissement peut rattacher votre enfant à votre compte.",
    ]);
  });
});

describe('what cannot be read', () => {
  it.each([
    ['their children', CHILDREN, 403],
    ['their seats', SEATS, 429],
    ['the lines', LINES, 429],
  ])('is not taken for a child without a bus: %s', async (_, route, status) => {
    let isRefused = true;
    const usual = ROUTES[route]!;
    const screen = await open({
      ...ROUTES,
      [route]: (...asked) => (isRefused ? json(status, {}) : usual(...asked)),
    });
    expect(screen.texts()).toContain(NOT_LOADED);
    expect(screen.shows('ne prend pas')).toBe(false);

    isRefused = false;
    await screen.press('Réessayer');

    expect(screen.texts()).not.toContain(NOT_LOADED);
    expect(screen.texts()).toContain('Place du marché');
  });

  it('is said so without a network', async () => {
    const screen = await open({
      [CHILDREN]: networkDown,
      [SEATS]: networkDown,
      [LINES]: networkDown,
    });
    expect(screen.allByRole('progressbar')).toHaveLength(1);

    await screen.wait(UNTIL_IT_GIVES_UP);

    expect(screen.texts()).toContain(NOT_LOADED);
    expect(screen.allByRole('progressbar')).toEqual([]);
  });

  it('leaves what was read before on the screen', async () => {
    let isDown = false;
    const screen = await open({
      ...ROUTES,
      [SEATS]: () => (isDown ? networkDown() : listOf(...school.seats)),
      [LINES]: () => (isDown ? networkDown() : listOf(...school.lines)),
    });

    isDown = true;
    await pullDown(screen);
    await screen.wait(UNTIL_IT_GIVES_UP);

    expect(screen.texts()).toEqual(expect.arrayContaining(['Place du marché', '07:20']));
    expect(screen.texts()).not.toContain(NOT_LOADED);
  });
});

describe('what the school changes', () => {
  const change = () => {
    school.seats = [seat({ stopId: 'station', stopName: 'Gare' })];
  };

  it('is read when the page is pulled down', async () => {
    const screen = await open();
    change();

    await pullDown(screen);

    expect(screen.texts()).toContain('Gare');
  });

  it('is read when the page is displayed again a while later', async () => {
    const screen = await open();
    change();

    await screen.wait(TEN_MINUTES);
    await screen.run(refetchStaleQueries);

    expect(screen.texts()).toContain('Gare');
  });
});

it('can be reached with the keyboard, then scrolled', async () => {
  const screen = await open();

  expect(screen.root.findByType(ScrollView).props.tabIndex).toBe(0);
});

it('speaks of the child of a nursery in the same words', async () => {
  school.children = [ADAM, LINA];
  const screen = await open(ROUTES, { school: { type: 'KINDERGARTEN' } });

  expect(screen.texts()).toEqual(
    expect.arrayContaining(['Adam ne prend pas le transport scolaire.', 'Place du marché']),
  );
  expect(screen.texts().filter((text) => /élève|classe|enseignant/i.test(text))).toEqual([]);
});

// In a browser, a text gives way to a longer neighbour unless it is told not to.
it('keeps the names one under the other, also when one of them is long', async () => {
  const screen = await open();

  const labels = ['Départ', 'Arrêt', 'Chauffeur'].map((label) => styleOf(screen, label));
  expect(new Set(labels.map(({ width }) => width)).size).toBe(1);
  for (const label of labels) expect(label).toMatchObject({ flexShrink: 0 });
});

describe('in Arabic', () => {
  it('writes the hours from left to right', async () => {
    const screen = await open(ROUTES, { language: 'ar' });

    for (const hour of ['07:10', '07:20', '15:45']) {
      expect(styleOf(screen, hour)).toMatchObject({ writingDirection: 'ltr' });
    }
  });

  // Forced from left to right, the two numbers of this one would stand side by side.
  it('leaves a number plate the direction of its letters', async () => {
    const plate = '123 تونس 4567';
    school.lines = [{ ...NORTH, vehiclePlate: plate }];
    const screen = await open(ROUTES, { language: 'ar' });

    expect(screen.texts()).toContain(plate);
    expect(styleOf(screen, plate).writingDirection).toBeUndefined();
  });
});
