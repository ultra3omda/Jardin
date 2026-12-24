import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DemoRequestAdmin } from '@/lib/api/admin-demo';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { useToastStore } from '@/lib/ui/use-toast';

import AdminDemoPage from '../page';
import { aDemoRequest } from './a-demo-request';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const REQUESTS = '/api/admin/demo-requests';

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

async function openPage(routes: Routes = {}, request: Partial<DemoRequestAdmin> = {}) {
  const sent = fakeSchoolRoutes({ [`GET ${REQUESTS}`]: () => [aDemoRequest(request)], ...routes });
  const user = userEvent.setup();
  render(<AdminDemoPage />, { wrapper: frenchTab() });
  return { sent, user, table: await screen.findByRole('table') };
}

const statusOf = (school: string) => screen.getByRole('combobox', { name: `Statut : ${school}` });
const messages = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('The demo requests', () => {
  it('say who asked, for how many pupils and since when', async () => {
    const { table } = await openPage();

    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => [header.textContent, header.getAttribute('scope')])).toEqual([
      ['École', 'col'],
      ['Contact', 'col'],
      ['Effectif', 'col'],
      ['Reçue le', 'col'],
      ['Statut', 'col'],
    ]);
    const row = screen.getByRole('row', { name: /École des Oliviers/ });
    expect(row).toHaveTextContent('lina@ecole.example');
    expect(row).toHaveTextContent('120');
    expect(row).toHaveTextContent('01/12/2026');
  });

  it('scroll inside their frame when the screen is too narrow', async () => {
    const { table } = await openPage();

    expect(table.parentElement).toHaveClass('relative', 'overflow-x-auto');
  });

  it('take a new status, named in words', async () => {
    const { sent, user } = await openPage({
      [`PATCH ${REQUESTS}/r1/status`]: () => aDemoRequest({ status: 'CONTACTED' }),
    });
    const status = statusOf('École des Oliviers');
    const choices = within(status).getAllByRole('option');
    expect(choices.map((choice) => choice.textContent)).toEqual([
      'Nouvelle',
      'Contactée',
      'Planifiée',
      'Terminée',
      'Refusée',
    ]);

    await user.selectOptions(status, 'Contactée');

    await waitFor(() => expect(messages()).toEqual(['Statut mis à jour : Contactée']));
    expect(sent.find(({ method }) => method === 'PATCH')?.body).toEqual({ status: 'CONTACTED' });
  });

  it('say in the words of the interface why a status was not saved', async () => {
    const { user } = await openPage({
      [`PATCH ${REQUESTS}/r1/status`]: () =>
        refuseWith(503, 'DATABASE_UNAVAILABLE', 'connect ECONNREFUSED'),
    });

    await user.selectOptions(statusOf('École des Oliviers'), 'Planifiée');

    await waitFor(() => expect(messages()).toHaveLength(1));
    expect(messages()[0]).toMatch(/momentanément indisponible/);
  });
});
