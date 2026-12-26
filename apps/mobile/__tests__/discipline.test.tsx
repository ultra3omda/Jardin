/** Discipline incidents on a phone: reported by the staff, closed and removed by the direction. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import ManageDisciplineScreen from '@/app/(app)/manage/discipline';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { pulses } from '@/lib/test-utils/pulses';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const READ = 'GET /api/discipline';
const REPORT = 'POST /api/discipline';
const RESOLVE = 'POST /api/discipline/i1/resolve';
const REMOVE = 'DELETE /api/discipline/i1';

const UNAVAILABLE = { code: 'TEMPORARILY_UNAVAILABLE' };

const DIRECTION: AuthUser = { ...TEACHER, id: 'admin', role: 'SCHOOL_ADMIN' };

const incident = (id: string, studentName: string, rest: object = {}) => ({
  id,
  studentId: 's1',
  studentName,
  type: 'SUSPENSION',
  occurredAt: '2026-10-14T00:00:00.000Z',
  description: 'Une dispute dans la cour.',
  sanction: null,
  status: 'OPEN',
  ...rest,
});

const DISPUTE = incident('i1', 'Lina Ben Ali');

const PUPILS = [
  { id: 's2', firstName: 'Adam', lastName: 'Zouari', classId: 'c1', className: 'CP A' },
];

type Handlers = Parameters<typeof installFakeApi>[0];

/** A school that remembers what is reported, resolved and removed. */
function openSchool(incidents: object[], others: Handlers = {}): FakeApi {
  let stored = incidents;
  return installFakeApi({
    'GET /api/students/directory': () => json(200, { items: PUPILS, total: PUPILS.length }),
    [READ]: ({ query }) => {
      const size = Number(query.pageSize);
      const start = (Number(query.page) - 1) * size;
      return json(200, { items: stored.slice(start, start + size), total: stored.length });
    },
    [REPORT]: ({ body }) => {
      const reported = incident('new', 'Adam Zouari', body as object);
      stored = [reported, ...stored];
      return json(201, reported);
    },
    [RESOLVE]: () => {
      stored = [{ ...DISPUTE, status: 'RESOLVED' }];
      return json(201, stored[0]);
    },
    [REMOVE]: () => {
      stored = [];
      return new Response(null, { status: 204 });
    },
    ...others,
  });
}

async function open(user: AuthUser = DIRECTION): Promise<Screen> {
  await openSession(sessionOf(user, 'current'));
  return render(
    <WithQueries>
      <ManageDisciplineScreen />
    </WithQueries>,
  );
}

// Wednesday 14 October, in the morning.
beforeEach(() => useFakeClock(Date.parse('2026-10-14T08:00:00.000Z')));

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('reporting an incident', () => {
  async function fill(screen: Screen) {
    await screen.press('Signaler un incident');
    await screen.press('Élève. Choisir un élève…');
    await screen.press('Zouari Adam', 'radio');
    await screen.type('Description', ' Il a caché le cartable de Lina. ');
  }

  it('is about today at the school, also in an app left open since yesterday', async () => {
    openSchool([]);
    const screen = await open();

    // Half past midnight on Thursday 15 October in Tunis; still Wednesday in London.
    jest.setSystemTime(Date.parse('2026-10-14T23:30:00.000Z'));
    await screen.press('Signaler un incident');

    expect(screen.field('Date').props.value).toBe('2026-10-15');
  });

  it('shows it in the list once it is saved', async () => {
    const api = openSchool([]);
    const screen = await open(TEACHER);
    expect(screen.shows('Aucun incident')).toBe(true);
    await fill(screen);
    const felt = pulses();

    await screen.press('Signaler');

    expect(felt).toEqual(['success']);
    expect(api.callsTo(REPORT).map(({ body }) => body)).toEqual([
      {
        studentId: 's2',
        type: 'MINOR',
        occurredAt: '2026-10-14',
        description: 'Il a caché le cartable de Lina.',
      },
    ]);
    expect(screen.shows('Adam Zouari')).toBe(true);
    expect(screen.allByRole('button', 'Signaler')).toEqual([]);
  });

  it('refuses a day that does not exist', async () => {
    const api = openSchool([]);
    const screen = await open();
    await fill(screen);
    await screen.type('Date', '2026-02-31');

    await screen.press('Signaler');

    expect(screen.shows('Écrivez la date ainsi : 2026-10-15')).toBe(true);
    expect(api.callsTo(REPORT)).toEqual([]);
  });

  it('keeps what was typed when it is not saved, and says why', async () => {
    openSchool([], { [REPORT]: () => json(503, UNAVAILABLE) });
    const screen = await open();
    await fill(screen);

    await screen.press('Signaler');

    expect(screen.shows("L'incident n'est pas enregistré. Klasso est très sollicité")).toBe(true);
    expect(screen.field('Description').props.value).toContain('le cartable de Lina');
  });
});

describe('the incidents of the school', () => {
  it('come by pages, with the words of the website', async () => {
    openSchool([DISPUTE, ...Array.from({ length: 20 }, (_, i) => incident(`x${i}`, `Élève ${i}`))]);
    const screen = await open();

    expect(screen.shows('Suspension')).toBe(true);
    expect(screen.shows('14/10/2026')).toBe(true);
    expect(screen.shows('En cours')).toBe(true);
    expect(screen.shows('20 sur 21')).toBe(true);
    await screen.press('Voir les incidents précédents');

    expect(screen.shows('Élève 19')).toBe(true);
  });

  it('are resolved once it is confirmed', async () => {
    const api = openSchool([DISPUTE]);
    const screen = await open();

    await screen.press('Résoudre : Lina Ben Ali, 14/10/2026');
    expect(api.callsTo(RESOLVE)).toEqual([]);
    await screen.press('Résoudre');

    expect(screen.shows('Résolu')).toBe(true);
    expect(screen.allByRole('button', 'Résoudre : Lina Ben Ali, 14/10/2026')).toEqual([]);
  });

  it('disappear once it is confirmed, and stay when that failed', async () => {
    let isDown = true;
    openSchool([DISPUTE], {
      [REMOVE]: () => (isDown ? json(503, UNAVAILABLE) : new Response(null, { status: 204 })),
    });
    const screen = await open();
    const felt = pulses();

    await screen.press('Supprimer : Lina Ben Ali, 14/10/2026');
    expect(felt).toEqual(['warning']);
    await screen.press('Supprimer');
    expect(screen.shows("L'incident n'est pas supprimé. Klasso est très sollicité")).toBe(true);

    isDown = false;
    await screen.press('Supprimer');
    expect(screen.allByRole('button', 'Supprimer')).toEqual([]);
  });

  it('are changed by the direction only', async () => {
    openSchool([DISPUTE]);
    const screen = await open(TEACHER);

    expect(screen.shows('Lina Ben Ali')).toBe(true);
    expect(screen.allByRole('button').map(({ props }) => props.accessibilityLabel)).toEqual([
      'Signaler un incident',
    ]);
  });
});
