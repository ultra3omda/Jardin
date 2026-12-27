/** What the first screen reads again, pulled down or shown again, and what it leaves alone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { useQuery, type QueryKey } from '@tanstack/react-query';

import DashboardScreen from '@/app/(app)/dashboard';
import { fetchApi } from '@/lib/api/client';
import { endSession, openSession } from '@/lib/auth/session';
import { isReadByHome } from '@/lib/dashboard/home-reads';
import { queryClient } from '@/lib/query-client';
import { leaveScreen, returnToScreen } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

import { overviewOf } from './support/dashboard-answer';

jest.setTimeout(60_000);

const NOW = Date.parse('2026-10-15T08:00:00.000Z');
const TODAY = '2026-10-15';
const OVERVIEW = 'GET /api/dashboard/overview';
const CLASSES = 'GET /api/classes';
const SHEET = 'GET /api/attendance/sheet';
const TEST = 'GET /api/evaluations/e1';
const BUSES = 'GET /api/transport/routes';

const CP = { id: 'cp', name: 'CP-A', level: 'CP', schoolYear: '2026-2027', studentCount: 1 };
const LINE = {
  studentId: 's1',
  firstName: 'Lina',
  lastName: 'Ben Ali',
  status: null,
  notes: null,
  recordedIn: null,
};

const openSchool = (): FakeApi =>
  installFakeApi({
    [OVERVIEW]: () => json(200, overviewOf({ today: TODAY })),
    [CLASSES]: () => json(200, { items: [CP], total: 1 }),
    [SHEET]: ({ query }) =>
      json(200, { ...query, className: CP.name, lastSaved: null, lines: [LINE] }),
    [TEST]: () => json(200, { id: 'e1' }),
    [BUSES]: () => json(200, []),
  });

/** What another screen of the app, left open in its tab, reads. */
function Elsewhere({ reads, from }: { reads: QueryKey; from: string }) {
  useQuery({ queryKey: reads, queryFn: () => fetchApi(from) });
  return null;
}

const A_TEST_BEING_MARKED: QueryKey = ['evaluations', 'detail', 'e1'];
const THE_BUSES: QueryKey = ['transport', 'routes'];
const THE_ROLL_CALL: QueryKey = ['attendance', 'sheet', 'cp', TODAY];

async function openHome(elsewhere: [QueryKey, string][] = []): Promise<Screen> {
  await openSession(sessionOf(TEACHER, 'current'));
  return render(
    <WithQueries>
      <>
        <DashboardScreen />
        {elsewhere.map(([reads, from]) => (
          <Elsewhere key={from} reads={reads} from={from} />
        ))}
      </>
    </WithQueries>,
  );
}

async function pullDown(screen: Screen): Promise<void> {
  const [list] = screen.root.findAll((node) => typeof node.props.onRefresh === 'function');
  await screen.run(() => (list!.props.onRefresh as () => void)());
  await screen.settle();
}

beforeEach(() => useFakeClock(NOW));

afterEach(async () => {
  await endSession(null);
  queryClient.clear();
  jest.useRealTimers();
});

describe('pulled down', () => {
  it('reads again what the first screen shows', async () => {
    const api = openSchool();
    const screen = await openHome();
    expect(screen.shows('Appel à faire')).toBe(true);

    await pullDown(screen);

    expect(api.callsTo(OVERVIEW)).toHaveLength(2);
    expect(api.callsTo(CLASSES)).toHaveLength(2);
    expect(api.callsTo(SHEET)).toHaveLength(2);
  });

  it('leaves alone what the other screens read, and what fills a form above all', async () => {
    const api = openSchool();
    const screen = await openHome([
      [A_TEST_BEING_MARKED, '/api/evaluations/e1'],
      [THE_BUSES, '/api/transport/routes'],
    ]);

    await pullDown(screen);

    expect(api.callsTo(TEST)).toHaveLength(1);
    expect(api.callsTo(BUSES)).toHaveLength(1);
  });

  it('does not read a register again under the roll call that is open on it', async () => {
    const api = openSchool();
    const screen = await openHome([
      [THE_ROLL_CALL, `/api/attendance/sheet?classId=cp&date=${TODAY}`],
    ]);
    const before = api.callsTo(SHEET).length;

    await pullDown(screen);

    expect(api.callsTo(SHEET)).toHaveLength(before);
    expect(api.callsTo(OVERVIEW)).toHaveLength(2);
  });
});

describe('shown again', () => {
  it('reads the registers of the classes again: the call may have been made elsewhere', async () => {
    const api = openSchool();
    const screen = await openHome();
    expect(api.callsTo(SHEET)).toHaveLength(1);

    await screen.run(() => {
      leaveScreen();
      returnToScreen();
    });
    await screen.settle();

    expect(api.callsTo(SHEET)).toHaveLength(2);
  });

  it('leaves a register alone while the roll call is open on it', async () => {
    const api = openSchool();
    const screen = await openHome([
      [THE_ROLL_CALL, `/api/attendance/sheet?classId=cp&date=${TODAY}`],
    ]);
    const before = api.callsTo(SHEET).length;

    await screen.run(() => {
      leaveScreen();
      returnToScreen();
    });
    await screen.settle();

    expect(api.callsTo(SHEET)).toHaveLength(before);
  });
});

describe('what the first screen calls its own', () => {
  const queryOf = (queryKey: QueryKey) => {
    queryClient.setQueryData(queryKey, {});
    return queryClient.getQueryCache().find({ queryKey })!;
  };

  it.each<[string, QueryKey]>([
    ['the figures', ['dashboard', 'overview']],
    ['the children of a parent', ['parent', 'children']],
    ['the journal', ['school-life', 'journal', 'latest']],
    ['the classes of a teacher', ['classes', 'mine', true]],
    ['the averages', ['evaluations', 'my-grades', '']],
  ])('%s', (_what, queryKey) => {
    expect(isReadByHome(queryOf(queryKey))).toBe(true);
  });

  it.each<[string, QueryKey]>([
    ['a roll call', ['attendance', 'sheet', 'cp', TODAY]],
    ['a test being marked', ['evaluations', 'detail', 'e1']],
    ['the look of the school', ['branding']],
    ['the buses', ['transport', 'routes']],
    ['a conversation', ['messaging', 'conversations']],
  ])('not %s', (_what, queryKey) => {
    expect(isReadByHome(queryOf(queryKey))).toBe(false);
  });
});
