import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';

import AdminOverviewPage from '../page';
import { FIGURES, figuresOf } from './platform-figures';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const OVERVIEW = 'GET /api/admin/overview';

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

describe('The dashboard of the platform', () => {
  it('names each figure, and writes the revenue out in full', async () => {
    fakeSchoolRoutes({ [OVERVIEW]: () => FIGURES });
    render(<AdminOverviewPage />, { wrapper: frenchTab() });

    expect(figuresOf(await screen.findAllByRole('term'))).toEqual({
      Établissements: '3',
      Utilisateurs: '1 412',
      Élèves: '640',
      'Demandes de démo en attente': '5',
      'Revenu mensuel récurrent': '89,833 TND',
    });
    expect(document.body).toHaveTextContent('2 abonnements actifs');
    expect(document.body).toHaveTextContent('Revenu annuel récurrent : 1 077,996 TND');
    expect(document.body).not.toHaveTextContent(/MRR|ARR|\(s\)| · /);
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
