import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';

import { FIGURES, figuresOf, SPREAD } from '../../__tests__/platform-figures';
import AdminAnalyticsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const ANALYTICS = 'GET /api/admin/analytics';
const OVERVIEW = 'GET /api/admin/overview';

const linesOf = async (title: string) =>
  within(await screen.findByRole('region', { name: title }))
    .getAllByRole('listitem')
    .map((line) => line.textContent);

beforeEach(() => signIn('SUPER_ADMIN'));
afterEach(closeSchool);

describe('The analytics of the platform', () => {
  it('sort schools and people by names, not by codes', async () => {
    fakeSchoolRoutes({ [ANALYTICS]: () => SPREAD, [OVERVIEW]: () => FIGURES });
    render(<AdminAnalyticsPage />, { wrapper: frenchTab() });

    expect(await linesOf("Par type d'établissement")).toEqual([
      'École primaire1',
      "Jardin d'enfants1",
      "Jardin d'enfants et école primaire1",
    ]);
    expect(await linesOf('Par langue')).toEqual(['Français2', 'Arabe1']);
    expect(await linesOf('Utilisateurs par rôle')).toEqual([
      expect.stringMatching(/^Parent1\s200$/),
      'Enseignant180',
      'Personnel28',
      'Direction4',
    ]);
  });

  it('tell the growth month by month to whoever cannot see the bars', async () => {
    fakeSchoolRoutes({ [ANALYTICS]: () => SPREAD, [OVERVIEW]: () => FIGURES });
    render(<AdminAnalyticsPage />, { wrapper: frenchTab() });

    const months = await screen.findByRole('list', { name: 'Croissance cumulée par mois' });
    const [march, april] = within(months).getAllByRole('listitem');
    expect(within(march!).getByText('mars 2026 : 1 établissement')).toBeInTheDocument();
    expect(within(april!).getByText('avril 2026 : 3 établissements')).toBeInTheDocument();
    expect(months).not.toHaveTextContent('2026-0');
  });

  it('write the figure of every bar beside it: no bar stands for a number alone', async () => {
    fakeSchoolRoutes({ [ANALYTICS]: () => SPREAD, [OVERVIEW]: () => FIGURES });
    render(<AdminAnalyticsPage />, { wrapper: frenchTab() });

    const months = await screen.findByRole('list', { name: 'Croissance cumulée par mois' });
    const [march, april] = within(months).getAllByRole('listitem');
    expect(within(march!).getByText('1')).toBeVisible();
    expect(within(april!).getByText('3')).toBeVisible();
  });

  it('write the revenue out in full', async () => {
    fakeSchoolRoutes({ [ANALYTICS]: () => SPREAD, [OVERVIEW]: () => FIGURES });
    render(<AdminAnalyticsPage />, { wrapper: frenchTab() });

    const revenue = await screen.findByRole('region', { name: 'Revenu (abonnements actifs)' });
    await within(revenue).findByText('Revenu annuel récurrent');
    expect(figuresOf(within(revenue).getAllByRole('listitem'))).toEqual({
      'Revenu mensuel récurrent': '89,833 TND',
      'Revenu annuel récurrent': '1 077,996 TND',
      'Abonnements actifs': '2',
    });
    expect(document.body).not.toHaveTextContent(/MRR|ARR|Churn|ARPU/);
  });

  it('let somebody ask for the revenue again, rather than wait for it for ever', async () => {
    let isDown = true;
    fakeSchoolRoutes({
      [ANALYTICS]: () => SPREAD,
      [OVERVIEW]: () => (isDown ? refuseWith(503, 'DOWN') : FIGURES),
    });
    render(<AdminAnalyticsPage />, { wrapper: frenchTab() });

    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(screen.queryByText(/Chargement/)).not.toBeInTheDocument();
    isDown = false;
    await userEvent.setup().click(retry);
    expect(await screen.findByText('Revenu annuel récurrent')).toBeInTheDocument();
  });

  it('say so when there is nothing to count yet', async () => {
    fakeSchoolRoutes({
      [ANALYTICS]: () => ({
        tenantGrowth: [],
        tenantsByType: [],
        tenantsByLocale: [],
        usersByRole: [],
      }),
      [OVERVIEW]: () => FIGURES,
    });
    render(<AdminAnalyticsPage />, { wrapper: frenchTab() });

    expect(await screen.findAllByText('Aucune donnée.')).toHaveLength(4);
  });
});
