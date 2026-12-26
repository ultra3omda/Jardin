import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';

import AdminOverviewPage from '../page';
import { FIGURES, figuresOf } from './platform-figures';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const OVERVIEW = 'GET /api/admin/overview';

const band = () => screen.findByRole('list', { name: 'Chiffres de la plateforme' });

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

describe('The dashboard of the platform', () => {
  it('names each figure, and writes the revenue out in full', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => FIGURES });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    expect(figuresOf(within(await band()).getAllByRole('listitem'))).toEqual({
      Établissements: '3',
      Utilisateurs: '1 412',
      Élèves: '640',
      'Revenu mensuel récurrent': '89,833 TND',
      'Revenu annuel récurrent': '1 077,996 TND',
    });
    expect(document.body).toHaveTextContent('2 abonnements actifs');
    expect(document.body).not.toHaveTextContent(/MRR|ARR|\(s\)| · /);
  });

  it('puts first what waits for an answer, and leads to it', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => FIGURES });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    const toHandle = await screen.findByRole('region', { name: "À traiter aujourd'hui" });
    expect(toHandle).toHaveTextContent('5 demandes de démo en attente');
    expect(
      within(toHandle).getByRole('link', { name: 'Voir les demandes de démo' }),
    ).toHaveAttribute('href', '/admin/demo');
    // What is to handle comes before the figures.
    expect(toHandle.compareDocumentPosition(await band())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('says nothing about what waits when nothing does', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => ({ ...FIGURES, pendingDemoRequests: 0 }) });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    await band();
    expect(screen.queryByRole('region', { name: "À traiter aujourd'hui" })).not.toBeInTheDocument();
  });

  it('leads from the number of schools to their list', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => FIGURES });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    expect(within(await band()).getByRole('link', { name: 'Établissements : 3' })).toHaveAttribute(
      'href',
      '/admin/tenants',
    );
  });

  it('counts a single subscription as one', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => ({ ...FIGURES, activeSubscriptions: 1 }) });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    expect(await screen.findByText('1 abonnement actif')).toBeInTheDocument();
  });

  it('still leads to the other pages when the figures cannot be read', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => refuseWith(503, 'DOWN') });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les indicateurs de la plateforme.',
    );
    const places = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(places).toEqual(['/admin/tenants', '/admin/demo', '/admin/analytics', '/admin/audit']);
  });
});
