/** The home page of Klasso itself, on the phone: its figures and the last events. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { ActivityIndicator } from 'react-native';

import '@/lib/i18n';
import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { queryClient } from '@/lib/query-client';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { read } from './support/home-in-language';

const FIGURES = {
  tenants: 4,
  users: 1200,
  students: 600,
  activeSubscriptions: 2,
  mrr: 500.5,
  arr: 6006,
  currency: 'TND',
  pendingDemoRequests: 0,
};
const EVENT = {
  id: 'a1',
  action: 'tenant.created',
  resource: 'tenant:t1',
  tenantName: 'École Les Jasmins',
  userEmail: null,
  createdAt: '2026-10-15T07:12:00.000Z',
};
const refused = () => json(403, { code: 'NOT_NOW' });
const happened = (...events: object[]) => ({
  'GET /api/admin/audit': () => json(200, { items: events, total: events.length }),
});

/** Longer than the wait that shows nothing. */
const SOON_AFTER = 250;

/** An answer that comes when the test gives it, however long the screen takes to be drawn. */
function held() {
  let give: (answer: Response) => void = () => undefined;
  const answer = new Promise<Response>((resolve) => {
    give = resolve;
  });
  return { answer, give: (response: Response) => give(response) };
}

const NO_EVENT = 'Aucun événement récent.';
const FIGURES_FAILED = 'Impossible de charger les chiffres de la plateforme.';
const EVENTS_FAILED = "Impossible de charger le journal d'audit.";

async function openHome(routes: Parameters<typeof installFakeApi>[0] = {}) {
  installFakeApi({
    'GET /api/admin/overview': () => json(200, FIGURES),
    'GET /api/admin/audit': () => json(200, { items: [EVENT], total: 1 }),
    ...routes,
  });
  return render(
    <WithQueries>
      <SuperAdminDashboard />
    </WithQueries>,
  );
}

afterEach(() => queryClient.clear());

it('gives each figure its name, and the revenue as an amount', async () => {
  const screen = await openHome();

  expect(read(screen).slice(0, 12)).toEqual([
    'Établissements',
    '4',
    'Utilisateurs',
    '1 200',
    'Élèves',
    '600',
    'Abonnements actifs',
    '2',
    'Revenu mensuel récurrent',
    '500,500 TND',
    'Revenu annuel récurrent',
    '6 006,000 TND',
  ]);
});

it.each([
  [0, []],
  [1, ['1 demande de démo en attente']],
  [3, ['3 demandes de démo en attente']],
])('counts the demos that wait for an answer (%i)', async (pendingDemoRequests, said) => {
  const screen = await openHome({
    'GET /api/admin/overview': () => json(200, { ...FIGURES, pendingDemoRequests }),
  });

  expect(screen.texts().filter((text) => text.includes('démo'))).toEqual(said);
});

it('reads the demos that wait before the figures', async () => {
  const screen = await openHome({
    'GET /api/admin/overview': () => json(200, { ...FIGURES, pendingDemoRequests: 3 }),
  });

  expect(read(screen).slice(0, 2)).toEqual(['3 demandes de démo en attente', 'Établissements']);
});

it('shows the shape of what is coming while it waits, never a wheel', async () => {
  const figures = held();
  const events = held();
  const screen = await openHome({
    'GET /api/admin/overview': () => figures.answer,
    'GET /api/admin/audit': () => events.answer,
  });

  await screen.run(() => new Promise((resolve) => setTimeout(resolve, SOON_AFTER)));

  expect(screen.allByRole('progressbar')).toHaveLength(2);
  expect(screen.root.findAll(({ type }) => type === ActivityIndicator)).toEqual([]);

  figures.give(json(200, FIGURES));
  events.give(json(200, { items: [EVENT], total: 1 }));
  await screen.settle();

  expect(screen.allByRole('progressbar')).toEqual([]);
  expect(screen.shows('Établissements')).toBe(true);
});

it('says what was done, in which school or by whom, and when on the clock of Klasso', async () => {
  const screen = await openHome(
    happened(
      { ...EVENT, action: 'student.updated' },
      {
        ...EVENT,
        id: 'a2',
        action: 'auth.login.success',
        tenantName: null,
        userEmail: 'amel@jasmins.test',
      },
      { ...EVENT, id: 'a3', action: 'admin.tenant.created', tenantName: null },
    ),
  );

  const texts = read(screen);
  expect(texts.slice(texts.indexOf("Journal d'audit") + 1)).toEqual([
    'Élève modifié',
    'École Les Jasmins',
    'jeudi 15 octobre 2026 à 08:12',
    'Connexion',
    'amel@jasmins.test',
    'jeudi 15 octobre 2026 à 08:12',
    'École créée',
    'jeudi 15 octobre 2026 à 08:12',
  ]);
});

it('writes the code of what it has no name for', async () => {
  const screen = await openHome(happened({ ...EVENT, action: 'moon.landed' }));

  expect(screen.texts()).toContain('moon.landed');
});

it('says that nothing happened only when it knows it', async () => {
  const screen = await openHome(happened());

  expect(screen.shows(NO_EVENT)).toBe(true);
});

it.each([
  ['the figures', 'GET /api/admin/overview', FIGURES_FAILED, FIGURES, 'Établissements'],
  [
    'the events',
    'GET /api/admin/audit',
    EVENTS_FAILED,
    { items: [EVENT], total: 1 },
    'Les Jasmins',
  ],
])(
  'says that %s could not be loaded, and tries again',
  async (_what, route, said, answer, shown) => {
    let isDown = true;
    const screen = await openHome({ [route]: () => (isDown ? refused() : json(200, answer)) });
    expect(screen.shows(said)).toBe(true);
    expect(screen.shows(NO_EVENT)).toBe(false);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows(said)).toBe(false);
    expect(screen.shows(shown)).toBe(true);
  },
);
