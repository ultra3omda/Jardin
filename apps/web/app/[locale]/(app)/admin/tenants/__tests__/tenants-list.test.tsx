import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { router } from '@/lib/api/__tests__/fake-navigation';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab } from '@/lib/api/__tests__/fake-school-routes';

import AdminTenantsPage from '../page';
import { aSchool } from './a-school';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(() => {
  closeSchool();
  router.push.mockClear();
});

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

it('says who directs each school, whatever became of the last invitation', async () => {
  fakeSchoolRoutes({
    'GET /api/admin/tenants': () => [
      aSchool({ id: 'a', name: 'Alpha', adminOnboarded: true, inviteStatus: 'expired' }),
      aSchool({ id: 'b', name: 'Beta' }),
      aSchool({ id: 'c', name: 'Gamma', inviteStatus: 'expired' }),
      aSchool({ id: 'd', name: 'Delta', inviteStatus: 'consumed', type: 'MIXED' }),
    ],
  });
  render(<AdminTenantsPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');

  expect(rowOf('Alpha')).toHaveTextContent('Direction active');
  expect(rowOf('Beta')).toHaveTextContent('Invitation en attente');
  expect(rowOf('Gamma')).toHaveTextContent('Invitation expirée');
  // The person who had answered has left since.
  expect(rowOf('Delta')).toHaveTextContent('Pas de directeur');
  expect(rowOf('Delta')).toHaveTextContent("Jardin d'enfants et école primaire");
  expect(within(rowOf('Beta')).getByRole('link', { name: 'Beta' })).toHaveAttribute(
    'href',
    '/admin/tenants/b',
  );
});

it('writes a large number of accounts as the page of the school does', async () => {
  fakeSchoolRoutes({ 'GET /api/admin/tenants': () => [aSchool({ usersCount: 1412 })] });
  render(<AdminTenantsPage />, { wrapper: frenchTab() });

  expect(await screen.findByRole('cell', { name: /^1\s412$/ })).toBeInTheDocument();
});

it('scrolls inside its frame when the screen is too narrow for it', async () => {
  fakeSchoolRoutes({ 'GET /api/admin/tenants': () => [aSchool()] });
  render(<AdminTenantsPage />, { wrapper: frenchTab() });

  expect((await screen.findByRole('table')).parentElement).toHaveClass(
    'relative',
    'overflow-x-auto',
  );
});

it('opens a school by a click anywhere on its row, and by the link of its name', async () => {
  fakeSchoolRoutes({
    'GET /api/admin/tenants': () => [
      aSchool({ id: 'a', name: 'Alpha' }),
      aSchool({ id: 'b', name: 'Beta' }),
    ],
  });
  const user = userEvent.setup();
  render(<AdminTenantsPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');

  await user.click(within(rowOf('Alpha')).getByText("Jardin d'enfants"));
  expect(router.push).toHaveBeenLastCalledWith('/admin/tenants/a');

  // The name is the one stop of the row for the keyboard: the row is not a second one.
  expect(within(rowOf('Beta')).getByRole('link', { name: 'Beta' })).toHaveAttribute(
    'href',
    '/admin/tenants/b',
  );
  expect(rowOf('Beta')).not.toHaveAttribute('tabindex');
  expect(screen.queryByRole('link', { name: /^Voir/ })).not.toBeInTheDocument();
});

it('says where the direction stands with a shape and a word, never a colour alone', async () => {
  fakeSchoolRoutes({
    'GET /api/admin/tenants': () => [
      aSchool({ id: 'a', name: 'Alpha', adminOnboarded: true }),
      aSchool({ id: 'b', name: 'Beta' }),
      aSchool({ id: 'c', name: 'Gamma', inviteStatus: 'expired' }),
      aSchool({ id: 'd', name: 'Delta', inviteStatus: null }),
    ],
  });
  render(<AdminTenantsPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');

  const chipIn = (school: string, word: string) =>
    within(rowOf(school)).getByText(word).closest('[data-status]');
  expect(chipIn('Alpha', 'Direction active')).toHaveAttribute('data-status', 'positive');
  expect(chipIn('Beta', 'Invitation en attente')).toHaveAttribute('data-status', 'info');
  expect(chipIn('Gamma', 'Invitation expirée')).toHaveAttribute('data-status', 'caution');
  expect(chipIn('Delta', 'Pas de directeur')).toHaveAttribute('data-status', 'negative');
  expect(chipIn('Delta', 'Pas de directeur')?.querySelector('svg')).not.toBeNull();
});

it('offers to create the first school where the list would be, and only there', async () => {
  fakeSchoolRoutes({ 'GET /api/admin/tenants': () => [] });
  render(<AdminTenantsPage />, { wrapper: frenchTab() });

  const nothing = await screen.findByRole('status', { name: 'Aucun établissement' });
  expect(within(nothing).getByRole('link', { name: 'Nouvelle école' })).toHaveAttribute(
    'href',
    '/admin/tenants/new',
  );
  // One filled button on the screen.
  expect(screen.getAllByRole('link', { name: 'Nouvelle école' })).toHaveLength(1);
});
