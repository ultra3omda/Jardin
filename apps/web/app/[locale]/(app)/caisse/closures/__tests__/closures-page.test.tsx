import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { router } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { closure, closures } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import ClosuresPage from '../page';

const CLOSURES = '/api/cash-register/closures';

const cellsOf = async (row: number) => {
  const table = within(await screen.findByRole('table', { name: 'Clôtures de caisse' }));
  return within(table.getAllByRole('row')[row]!).getAllByRole('cell');
};

beforeEach(() => {
  signIn('STAFF');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
});
afterEach(closeSchool);

describe('the closings of the till', () => {
  it('say who closed it, and that the money was all there', async () => {
    fakeSchoolApi({ [CLOSURES]: () => closures([closure()]) });
    renderScreen(<ClosuresPage />);

    const [closedOn, closer, expected, counted, gap] = await cellsOf(1);
    expect(closedOn).toHaveTextContent('5 oct. 2026');
    expect(closer).toHaveTextContent('Sami Gharbi');
    expect(expected).toHaveTextContent(/^124,500\sTND$/);
    expect(counted).toHaveTextContent(/^124,500\sTND$/);
    expect(gap).toHaveTextContent('Le compte est juste');
    expect(gap!.querySelector('.text-destructive')).toBeNull();
  });

  it('say how much was missing', async () => {
    const short = closure({ countedAmount: 120, variance: -4.5 });
    fakeSchoolApi({ [CLOSURES]: () => closures([short]) });
    renderScreen(<ClosuresPage />);

    expect((await cellsOf(1))[4]).toHaveTextContent(/^Manquant : 4,500\sTND$/);
  });

  it('do not make up an amount that was not kept', async () => {
    const old = closure({ expectedAmount: null, countedAmount: null, variance: null });
    fakeSchoolApi({ [CLOSURES]: () => closures([old]) });
    renderScreen(<ClosuresPage />);

    const cells = await cellsOf(1);
    for (const cell of cells.slice(2, 5)) expect(cell).toHaveTextContent('Inconnu');
  });

  it('are asked one page at a time', async () => {
    const requested = fakeSchoolApi({ [CLOSURES]: () => closures([closure()], 60) });
    renderScreen(<ClosuresPage />);
    expect(await screen.findByText('60 clôtures')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    await waitFor(() => expect(requested).toContain(`${CLOSURES}?page=2&pageSize=25`));
  });

  it('lead to the movements of the day', async () => {
    fakeSchoolApi({ [CLOSURES]: () => closures([closure()]) });
    renderScreen(<ClosuresPage />);

    expect(await screen.findByRole('link', { name: /^Voir/ })).toHaveAttribute(
      'href',
      '/caisse/closures/till-1',
    );
    // The link is the day of the closing, the one stop of the row for the keyboard; a click
    // anywhere on the row opens the same page.
    const [, row] = await screen.findAllByRole('row');
    expect(within(row!).getByRole('link')).toHaveTextContent('05 oct. 2026');
    expect(row).not.toHaveAttribute('tabindex');
    router.push.mockClear();
    await userEvent.click(within(row!).getAllByText('Sami Gharbi')[0]!);
    expect(router.push.mock.calls).toEqual([['/caisse/closures/till-1']]);
  });

  it('are not said to be missing when they could not be loaded', async () => {
    fakeSchoolApi({ [CLOSURES]: () => refuse(503) });
    renderScreen(<ClosuresPage />);

    expect(await screen.findByText('Impossible de charger les clôtures.')).toBeInTheDocument();
    expect(screen.queryByText('Aucune clôture')).toBeNull();
  });
});

readsInArabic('the closings of the till', {
  role: 'SCHOOL_ADMIN',
  page: () => <ClosuresPage />,
  routes: {
    [CLOSURES]: () => closures([closure({ closedByName: 'سامي الغربي', variance: -4.5 })]),
  },
});
