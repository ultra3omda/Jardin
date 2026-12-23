/** Times of the safety registers and of the menus: those of the school, not of the phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { JSX } from 'react';

import { MenusSection } from '@/components/canteen/menus-section';
import { DrillsTab } from '@/components/security/drills-tab';
import { IncidentsTab } from '@/components/security/incidents-tab';
import { VisitorsTab } from '@/components/security/visitors-tab';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { SCHOOL, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

jest.setTimeout(60_000);

/** Half past three in the night of the 15th in Dubai, still the 14th for a phone in UTC. */
const NOW = Date.parse('2026-10-14T23:30:00.000Z');
const ONE_HOUR_MS = 60 * 60 * 1000;
/** Neither UTC nor the zone of the machine that runs the tests. */
const FAR_SCHOOL = { ...SCHOOL, timezone: 'Asia/Dubai' };

interface Register {
  name: string;
  path: string;
  screen: JSX.Element;
  /** An entry of 14:00 at school. */
  entry: object;
  /** Opens the form, and what the form still needs to be sent. */
  add: string;
  fill: (screen: Screen) => Promise<void>;
  send: string;
  /** The field of the API that says when it happened. */
  when: 'occurredAt' | 'conductedAt';
}

const TWO_PM = '2026-10-15T10:00:00.000Z';

const REGISTERS: Register[] = [
  {
    name: 'an incident',
    path: '/api/security-incidents',
    screen: <IncidentsTab />,
    entry: { type: 'THEFT', severity: 'LOW', status: 'OPEN', description: '', occurredAt: TWO_PM },
    add: 'Signaler',
    fill: (screen) => screen.type('Description', 'Un portail resté ouvert'),
    send: 'Signaler',
    when: 'occurredAt',
  },
  {
    name: 'a drill',
    path: '/api/safety-drills',
    screen: <DrillsTab />,
    entry: { type: 'FIRE', conductedAt: TWO_PM },
    add: 'Nouvel exercice',
    fill: () => Promise.resolve(),
    send: 'Enregistrer',
    when: 'conductedAt',
  },
];

function fakeRegister(path: string, entries: object[] = []): FakeApi {
  const items = entries.map((entry, i) => ({ id: `e${i}`, ...entry }));
  return installFakeApi({
    [`GET ${path}`]: () => json(200, { items, total: items.length }),
    [`POST ${path}`]: () => json(201, {}),
  });
}

/** The last button of that name: the form covers the one that opened it. */
async function send(screen: Screen, name: string): Promise<void> {
  const click = screen.allByRole('button', name).at(-1)?.props.onClick as (event: object) => void;
  await screen.run(() => click({ stopPropagation: () => undefined }));
}

beforeEach(async () => {
  useFakeClock(NOW);
  await openSession({
    ...sessionOf({ ...TEACHER, role: 'SCHOOL_ADMIN' }, 'current'),
    tenant: FAR_SCHOOL,
  });
});
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe.each(REGISTERS)('When $name happened', ({ path, screen: tab, ...register }) => {
  const openRegister = () => render(<WithQueries>{tab}</WithQueries>);

  it('is recorded and shown at the time of the school', async () => {
    const api = fakeRegister(path, [register.entry]);
    const screen = await openRegister();
    expect(screen.shows('15/10/2026 14:00')).toBe(true);

    await screen.press(register.add);
    await register.fill(screen);
    await screen.type('Heure', '14:00');
    await send(screen, register.send);

    expect(api.callsTo(`POST ${path}`)[0]?.body).toMatchObject({ [register.when]: TWO_PM });
  });

  it.each(['14h', '14 h 00'])('is understood when it is typed %s', async (hour) => {
    const api = fakeRegister(path);
    const screen = await openRegister();
    await screen.press(register.add);
    await register.fill(screen);
    await screen.type('Heure', hour);
    await send(screen, register.send);

    expect(api.callsTo(`POST ${path}`)[0]?.body).toMatchObject({ [register.when]: TWO_PM });
  });

  it('starts on the moment the form is opened', async () => {
    fakeRegister(path);
    const screen = await openRegister();
    await screen.wait(ONE_HOUR_MS);
    await screen.press(register.add);

    expect(screen.field('Date').props.value).toBe('2026-10-15');
    expect(screen.field('Heure').props.value).toBe('04:30');
  });

  it('is asked again when it is no real day or hour, and nothing is sent', async () => {
    const api = fakeRegister(path);
    const screen = await openRegister();
    await screen.press(register.add);
    await register.fill(screen);
    await screen.type('Date', '2026-02-31');
    await screen.type('Heure', '25:00');
    await send(screen, register.send);

    expect(screen.texts()).toEqual(expect.arrayContaining(['Format AAAA-MM-JJ', 'Format HH:MM']));
    expect(api.callsTo(`POST ${path}`)).toEqual([]);
  });
});

it('shows when a visitor came in and left at the time of the school', async () => {
  const visit = {
    visitorName: 'Mme Gharbi',
    checkInAt: TWO_PM,
    checkOutAt: '2026-10-15T11:15:00Z',
  };
  fakeRegister('/api/visitor-logs', [visit]);
  const screen = await render(
    <WithQueries>
      <VisitorsTab />
    </WithQueries>,
  );

  expect(screen.shows('Entrée 15/10/2026 14:00')).toBe(true);
  expect(screen.shows('sortie 15/10/2026 15:15')).toBe(true);
});

it('writes a new menu for the day of the school, and refuses a day that does not exist', async () => {
  const api = fakeRegister('/api/canteen-menus');
  const screen = await render(
    <WithQueries>
      <MenusSection />
    </WithQueries>,
  );
  await screen.press('Nouveau menu');
  expect(screen.field('Date').props.value).toBe('2026-10-15');

  await screen.type('Date', '2026-02-31');
  await screen.press('Créer');
  expect(screen.texts()).toContain('Format AAAA-MM-JJ');
  expect(api.callsTo('POST /api/canteen-menus')).toEqual([]);
});
