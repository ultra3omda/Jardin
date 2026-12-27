/** What a parent reads on a phone about the days, the conduct and the health of their children. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import ParentAttendanceScreen from '@/app/(app)/parent/attendance';
import ParentDisciplineScreen from '@/app/(app)/parent/discipline';
import ParentHealthScreen from '@/app/(app)/parent/health';
import { endSession, openSession } from '@/lib/auth/session';
import { knownScreen } from '@/lib/notifications/routes';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const LINA = { studentId: 's1', studentName: 'Lina Ben Ali' };

/** The twentieth part of what the API keeps, as it gives it. */
const listOf =
  (...items: object[]) =>
  ({ query }: { query: Record<string, string> }) => {
    const size = Number(query.pageSize);
    const start = (Number(query.page) - 1) * size;
    return json(200, { items: items.slice(start, start + size), total: items.length });
  };

let api: FakeApi;

async function open(screen: ReactElement, routes: Parameters<typeof installFakeApi>[0]) {
  api = installFakeApi(routes);
  await openSession(sessionOf(PARENT, 'current'));
  return render(<WithQueries>{screen}</WithQueries>);
}

const askedFor = () => api.calls.map(({ method, path }) => `${method} ${path}`);

// The part of a screen that is shown is in its address: each test opens the screen afresh.
beforeEach(() => visit('/parent/health'));

afterEach(async () => {
  await endSession(null);
  jest.restoreAllMocks();
  // The links of the test environment are a mock already: it keeps its calls.
  jest.clearAllMocks();
});

describe('the attendance of the children', () => {
  const DAYS = 'GET /api/attendance/my-children';
  const day = (id: string, date: string, status: string, notes: string | null = null) => ({
    ...LINA,
    id,
    date,
    status,
    notes,
  });

  it('says how each day went, with what the teacher noted', async () => {
    const screen = await open(<ParentAttendanceScreen />, {
      [DAYS]: listOf(
        day('a2', '2026-10-15', 'ABSENT', 'Certificat reçu'),
        day('a1', '2026-10-14', 'PRESENT'),
      ),
    });

    expect(screen.texts()).toEqual([
      'jeudi 15 octobre 2026',
      'Absent',
      'Lina Ben Ali',
      'Certificat reçu',
      'mercredi 14 octobre 2026',
      'Présent',
      'Lina Ben Ali',
    ]);
  });

  it('goes back as far as the school does', async () => {
    const days = Array.from({ length: 21 }, (_, i) =>
      day(`a${i}`, '2026-10-15', 'PRESENT', `n${i}`),
    );
    const screen = await open(<ParentAttendanceScreen />, { [DAYS]: listOf(...days) });
    expect(screen.shows('n20')).toBe(false);

    await screen.press('Voir les jours précédents');

    expect(screen.shows('n20')).toBe(true);
  });

  it('does not take a failure for a child nobody has recorded', async () => {
    let isDown = true;
    const screen = await open(<ParentAttendanceScreen />, {
      [DAYS]: (call) => (isDown ? json(429, {}) : listOf()(call)),
    });
    expect(screen.shows('Impossible de charger les présences.')).toBe(true);
    expect(screen.shows('Aucun relevé de présence')).toBe(false);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows('Aucun relevé de présence')).toBe(true);
  });
});

describe('the incidents of the children', () => {
  it('are read, and changed by the school only', async () => {
    const screen = await open(<ParentDisciplineScreen />, {
      'GET /api/discipline': listOf({
        ...LINA,
        id: 'd1',
        type: 'MINOR',
        occurredAt: '2026-10-15T00:00:00.000Z',
        description: 'A bousculé un camarade.',
        sanction: 'Avertissement oral',
        status: 'OPEN',
      }),
    });

    expect(screen.shows('A bousculé un camarade.')).toBe(true);
    expect(screen.shows('Sanction : Avertissement oral')).toBe(true);
    expect(screen.allByRole('button')).toEqual([]);
  });
});

describe('the health of the children', () => {
  const VISIT = {
    ...LINA,
    id: 'v1',
    // Half past midnight on Thursday 15 October in Tunis; still Wednesday in London.
    visitedAt: '2026-10-14T23:30:00.000Z',
    reason: 'Maux de tête',
    treatment: 'Repos de 30 minutes',
    temperature: 38.5,
    outcome: 'SENT_HOME',
  };
  const VACCINE = {
    ...LINA,
    id: 'x1',
    vaccineName: 'DTP',
    administeredAt: '2026-10-15T00:00:00.000Z',
    nextDueAt: '2031-10-15T00:00:00.000Z',
    notes: 'Bras gauche',
  };
  const RECORD = {
    ...LINA,
    id: 'r1',
    allergies: 'Arachides',
    doctorName: 'Dr Ayari',
    doctorPhone: '+216 70 000 001',
    emergencyContactName: 'Sa mère',
    emergencyContactPhone: '+216 20 000 002',
    notes: 'Porte des lunettes',
  };
  const ROUTES = {
    'GET /api/infirmary-visits': listOf(VISIT),
    'GET /api/vaccinations': listOf(VACCINE),
    'GET /api/health-records': listOf(RECORD),
  };
  const openHealth = (routes = ROUTES): Promise<Screen> => open(<ParentHealthScreen />, routes);

  it('opens on the infirmary, where a notification leads', async () => {
    const screen = await openHealth();

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Lina Ben Ali',
        'Retour à la maison',
        'jeudi 15 octobre 2026 à 00:30',
        'Maux de tête',
        'Soin apporté : Repos de 30 minutes',
        'Température : 38,5 °C',
      ]),
    );
    expect(askedFor()).toEqual(['GET /api/infirmary-visits']);
  });

  it('tells the vaccines, and when the next one is due', async () => {
    const screen = await openHealth();

    await screen.press('Vaccinations', 'tab');

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'DTP',
        'Lina Ben Ali, 15/10/2026',
        'Prochain rappel : 15/10/2031',
        'Bras gauche',
      ]),
    );
  });

  it('marks the booster the school wrote down with its date, and nothing else', async () => {
    const withoutBooster = { ...VACCINE, id: 'x2', vaccineName: 'BCG', nextDueAt: null };
    const screen = await openHealth({
      ...ROUTES,
      'GET /api/vaccinations': listOf(VACCINE, withoutBooster),
    });

    await screen.press('Vaccinations', 'tab');

    // The chips of the screen: one, whose word is the date. A vaccine without a next date says
    // nothing of what is left to do, which the school never wrote.
    const chips = screen.allByRole('text').map(({ props }) => props.accessibilityLabel);
    expect(chips).toEqual(['Prochain rappel : 15/10/2031']);
    expect(screen.texts().filter((text) => text.startsWith('Prochain rappel'))).toHaveLength(1);
    expect(screen.texts()).toEqual(expect.arrayContaining(['DTP', 'BCG']));
  });

  it('opens on the infirmary when a notification names it, whatever part was open', async () => {
    const route = knownScreen('/(app)/parent/health');
    const [address, query] = String(route).split('?');
    visit('/parent/health', { tab: 'record' });
    const screen = await openHealth();
    expect(askedFor()).toEqual(['GET /api/health-records']);

    // As the navigator does with the address of the notification.
    await screen.run(() => router.setParams(Object.fromEntries(new URLSearchParams(query))));

    expect(address).toBe('/(app)/parent/health');
    expect(screen.shows('Maux de tête')).toBe(true);
    expect(askedFor()).toEqual(['GET /api/health-records', 'GET /api/infirmary-visits']);
  });

  it('shows all that the school keeps, and changes nothing', async () => {
    const screen = await openHealth();

    await screen.press('Dossier', 'tab');

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Allergies : Arachides',
        'Urgence : Sa mère',
        '+216 20 000 002',
        'Médecin traitant : Dr Ayari',
        '+216 70 000 001',
        'Notes : Porte des lunettes',
      ]),
    );
    expect(screen.allByRole('button')).toEqual([]);
  });

  it('says of each part that there is nothing in it', async () => {
    const screen = await openHealth({
      'GET /api/infirmary-visits': listOf(),
      'GET /api/vaccinations': listOf(),
      'GET /api/health-records': listOf(),
    });
    expect(screen.shows("Aucun passage à l'infirmerie")).toBe(true);

    await screen.press('Vaccinations', 'tab');
    expect(screen.shows('Aucune vaccination')).toBe(true);

    await screen.press('Dossier', 'tab');
    expect(screen.shows('Aucun dossier de santé')).toBe(true);
  });
});

describe('a phone number', () => {
  it('is called with a touch', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await open(<ParentHealthScreen />, {
      'GET /api/infirmary-visits': listOf(),
      'GET /api/health-records': listOf({
        ...LINA,
        id: 'r1',
        emergencyContactPhone: '+216 (20) 000.002',
      }),
    });
    await screen.press('Dossier', 'tab');

    await screen.press('Appeler le +216 (20) 000.002', 'link');

    expect(opened.mock.calls).toEqual([['tel:+21620000002']]);
  });
});
