import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab } from '@/lib/api/__tests__/fake-school-routes';

import AdminTenantsPage from '../page';
import { aSchool } from './a-school';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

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
