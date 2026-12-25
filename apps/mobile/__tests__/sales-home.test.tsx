/** What a sales agent reads first, on the phone: where the schools that they registered stand. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import '@/lib/i18n';
import { CommercialDashboard } from '@/components/dashboard/commercial-dashboard';
import { ORGANIZATIONS_KEY } from '@/lib/api/commercial';
import { queryClient } from '@/lib/query-client';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { anOrganization } from './support/an-organization';

const SCHOOLS = [
  anOrganization({ id: 'o1', contractsCount: 1 }),
  anOrganization({ id: 'o2', status: 'PENDING_ONBOARDING', contractsCount: 0 }),
  anOrganization({ id: 'o3', status: 'PENDING_ONBOARDING', contractsCount: 2 }),
];
const FIGURES = [
  ['Organisations', '3'],
  ['Pas encore ouvertes', '2'],
  ['Ouvertes', '1'],
  ['Contrats', '3'],
].flat();
const FAILED = 'Impossible de charger les organisations.';

/** `isDown` says at each call whether the API refuses to answer. */
async function openHome(isDown: () => boolean = () => false) {
  installFakeApi({
    'GET /api/commercial/organizations': () =>
      isDown() ? json(403, { code: 'NOT_NOW' }) : json(200, SCHOOLS),
  });
  return render(
    <WithQueries>
      <CommercialDashboard />
    </WithQueries>,
  );
}

beforeEach(() => visit('/dashboard'));
afterEach(() => queryClient.clear());

it('counts the schools, those that are still to be opened, and the contracts', async () => {
  const screen = await openHome();

  expect(screen.texts().slice(0, FIGURES.length)).toEqual(FIGURES);
});

it('leads to the list, and to a new school with the list behind it', async () => {
  const screen = await openHome();

  await screen.press('Organisations');
  await screen.press('Nouvelle organisation');

  expect(router.push.mock.calls).toEqual([
    ['/(app)/commercial', { withAnchor: false }],
    ['/(app)/commercial/new', { withAnchor: true }],
  ]);
});

it('says that the schools could not be loaded, never zero, and tries again', async () => {
  let isDown = true;
  const screen = await openHome(() => isDown);
  expect(screen.shows(FAILED)).toBe(true);
  expect(screen.shows('0')).toBe(false);
  // A school can be registered all the same.
  expect(screen.allByRole('button', 'Nouvelle organisation')).toHaveLength(1);

  isDown = false;
  await screen.press('Réessayer');

  expect(screen.shows(FAILED)).toBe(false);
  expect(screen.texts().slice(0, FIGURES.length)).toEqual(FIGURES);
});

it('keeps its figures when they cannot be read again', async () => {
  let isDown = false;
  const screen = await openHome(() => isDown);

  isDown = true;
  await screen.run(() => queryClient.invalidateQueries({ queryKey: ORGANIZATIONS_KEY }));

  expect(screen.shows(FAILED)).toBe(false);
  expect(screen.texts().slice(0, FIGURES.length)).toEqual(FIGURES);
});
