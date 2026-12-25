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
/** What the only request on the page says under a heading. */
function under(heading: string): HTMLElement {
  const headings = screen.getAllByRole('columnheader').map(({ textContent }) => textContent);
  return screen.getAllByRole('cell')[headings.indexOf(heading)]!;
}
const messages = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('The demo requests', () => {
  it('say who asked, for how many pupils, what they wrote and since when', async () => {
    const { table } = await openPage();

    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => [header.textContent, header.getAttribute('scope')])).toEqual([
      ['École', 'col'],
      ['Contact', 'col'],
      ['Effectif', 'col'],
      ['Message', 'col'],
      ['Reçue le', 'col'],
      ['Statut', 'col'],
    ]);
    const row = screen.getByRole('row', { name: /École des Oliviers/ });
    expect(row).toHaveTextContent('Lina Trabelsi');
    expect(row).toHaveTextContent('Entre 50 et 200');
    expect(row).toHaveTextContent('Nous ouvrons en septembre.');
    expect(row).toHaveTextContent('01/12/2026');
  });

  it('tell how to answer: an address, a number and a language', async () => {
    await openPage();

    const links = within(under('Contact')).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href'), link.dir])).toEqual([
      ['lina@ecole.example', 'mailto:lina@ecole.example', 'ltr'],
      ['+216 20-111 222', 'tel:+21620111222', 'ltr'],
    ]);
    expect(under('Contact')).toHaveTextContent('Langue : Français');
  });

  it('write to the whole address, whatever the prospect put in it', async () => {
    await openPage({}, { email: 'lina?cc=karim@ecole.example' });

    expect(screen.getByRole('link', { name: 'lina?cc=karim@ecole.example' })).toHaveAttribute(
      'href',
      'mailto:lina%3Fcc%3Dkarim@ecole.example',
    );
  });

  it('leave out what the prospect did not give', async () => {
    const nothing = { firstName: null, lastName: null, phone: null, locale: null, message: null };
    await openPage({}, nothing);

    expect(under('Contact').textContent).toBe('lina@ecole.example');
    expect(under('Message').textContent).toBe('—');
  });

  it.each([
    ['<50', 'Moins de 50'],
    ['50-200', 'Entre 50 et 200'],
    ['200-500', 'Entre 200 et 500'],
    ['500+', 'Plus de 500'],
    // The oldest requests hold a number.
    ['120', '120'],
    [null, '—'],
  ])('say the size « %s » in the words of the form', async (studentsCount, words) => {
    await openPage({}, { studentsCount });

    expect(under('Effectif').textContent).toBe(words);
  });

  it('let a long message be read to its last word', async () => {
    const message = `${'Nous cherchons un outil pour nos trois écoles. '.repeat(8)}Appelez-moi après 16 h.`;
    const { user } = await openPage({}, { message });
    expect(under('Message')).not.toHaveTextContent('Appelez-moi');

    await user.click(
      screen.getByRole('button', { name: 'Lire la suite de « École des Oliviers »' }),
    );

    expect(under('Message')).toHaveTextContent('Appelez-moi après 16 h.');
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
