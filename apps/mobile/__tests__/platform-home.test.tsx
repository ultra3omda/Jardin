/** The home page of Klasso itself, on the phone: its figures and the last events. */
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { queryClient } from '@/lib/query-client';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';

const FIGURES = {
  tenants: 4,
  users: 120,
  students: 600,
  activeSubscriptions: 2,
  mrr: 500,
  arr: 6000,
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

it('says that nothing happened only when it knows it', async () => {
  const screen = await openHome({
    'GET /api/admin/audit': () => json(200, { items: [], total: 0 }),
  });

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
