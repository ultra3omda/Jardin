import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import HrPage from '../page';
import { aSimulation, SIMULATIONS } from './pay-simulation';
import { allOf } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const POST = `POST ${SIMULATIONS}`;
/** Spaces that do not break, and the sign of a negative amount, as they are typed. */
const plain = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').replace(/−/g, '-');

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-20T09:00:00Z'), toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

const dialog = () => within(screen.getByRole('dialog'));

/** A school without any payslip yet: the simulator is there all the same. */
async function open(answer: () => unknown = () => aSimulation()) {
  const requests = fakeSchoolRoutes({
    'GET /api/hr/payslips': () => allOf(),
    [POST]: answer,
  });
  const user = userEvent.setup();
  goTo('/fr/hr?tab=payslips');
  render(<HrPage />, { wrapper: frenchTab() });
  await user.click(await screen.findByRole('button', { name: 'Simuler une paie' }));
  const sent = () => requests.filter(({ method }) => method === 'POST').map(({ body }) => body);
  const calculate = () => user.click(dialog().getByRole('button', { name: 'Calculer' }));
  return { user, sent, calculate };
}

const rows = (name: string) =>
  within(dialog().getByRole('table', { name }))
    .getAllByRole('row')
    .map(({ textContent }) => plain(textContent));

describe('The simulation of a pay', () => {
  it('starts from this month and somebody single, and sends only what was typed', async () => {
    const { user, sent, calculate } = await open();
    expect(dialog().getByLabelText(/^Mois/)).toHaveValue('2027-01');

    await calculate();
    expect(sent()).toEqual([]);
    await user.type(dialog().getByLabelText(/^Salaire brut/), '2000');
    await user.type(dialog().getByLabelText(/^Prime exceptionnelle/), '150,5');
    await user.selectOptions(dialog().getByLabelText('Payée'), 'Le mois suivant');
    await user.selectOptions(dialog().getByLabelText('Chef de famille'), 'Oui');
    await calculate();
    await dialog().findByRole('heading', { name: 'Janvier 2027' });

    expect(sent()).toEqual([
      {
        period: '2027-01',
        isPaidNextMonth: true,
        monthlySalary: 2000,
        exceptionalPay: 150.5,
        isHeadOfFamily: true,
        dependentChildren: 0,
        studentChildren: 0,
        disabledChildren: 0,
        taxRegime: 'SCALE',
        isCnssLiable: true,
      },
    ]);
  });

  it('shows how each amount was worked out, and that it is an estimate', async () => {
    const { user, calculate } = await open();
    await user.type(dialog().getByLabelText(/^Salaire brut/), '2000');
    await calculate();

    const title = await dialog().findByRole('heading', { name: 'Janvier 2027' });
    expect(title).toHaveFocus();
    expect(dialog().getByText(/ne payez personne sur cette base/)).toBeInTheDocument();
    expect(dialog().getByText(/inférieur au minimum légal/)).toBeInTheDocument();
    expect(dialog().getByText(/taux d'accident du travail/)).toBeInTheDocument();
    expect(rows('Du brut au net')).toEqual([
      'Salaire de base2 000,000 TND',
      'Brut2 000,000 TND',
      "Cotisation CNSS de l'employé9,18 % de 2 000,000 TND-183,600 TND",
      'Impôt sur le revenuSur un revenu imposable de 19 676,800 TND par an-264,100 TND',
      'Impôt sur la prime exceptionnelleSur 150,000 TND de revenu imposable en plus-37,500 TND',
      "Contribution sociale de solidarité0,5 % d'un revenu imposable de 19 676,800 TND par an-8,199 TND",
      'NEW_LINESur 10,000 TND-1,000 TND',
      'Retenues-494,399 TND',
      'Net à payer1 505,601 TND',
    ]);
    expect(rows("Ce que paie l'établissement")).toEqual([
      'Brut2 000,000 TND',
      "Cotisation CNSS de l'employeur16,57 % de 2 000,000 TND331,400 TND",
      'Coût total du mois2 331,400 TND',
    ]);
  });

  it('goes back to what was typed', async () => {
    const { user, calculate } = await open();
    await user.type(dialog().getByLabelText(/^Salaire brut/), '2000');
    await calculate();
    await user.click(await dialog().findByRole('button', { name: 'Modifier les données' }));

    expect(dialog().getByLabelText(/^Mois/)).toHaveFocus();
    expect(dialog().getByLabelText(/^Salaire brut/)).toHaveDisplayValue(/2000/);
  });

  it('says why it is not calculated, or that the month cannot be', async () => {
    const { user, sent, calculate } = await open(() =>
      refuseWith(400, 'SIMULATION_MONTH_OUT_OF_REACH'),
    );
    const month = dialog().getByLabelText(/^Mois/);
    await user.type(dialog().getByLabelText(/^Salaire brut/), '2000');
    await user.clear(month);
    await user.type(month, '2025-12');
    await calculate();
    expect(await dialog().findByText(/entre janvier 2026/)).toBeInTheDocument();
    expect(sent()).toEqual([]);

    await user.clear(month);
    await user.type(month, '2027-02');
    await calculate();
    expect(await dialog().findByRole('alert')).toHaveTextContent(
      /La paie n'est pas calculée.*Klasso ne connaît pas les règles/,
    );
  });
});

const inArabic = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/hr/payslips': () => allOf(),
    [SIMULATIONS]: () => aSimulation({ isKnown: true }),
  },
  page: () => {
    goTo('/ar/hr?tab=payslips');
    return <HrPage />;
  },
} as const;
const openWindow = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click((await screen.findAllByRole('button')).at(-1)!);
  return dialog();
};

readsInArabic('A pay to simulate', { ...inArabic, open: openWindow });

readsInArabic('A pay to simulate, without its salary', {
  ...inArabic,
  open: async (user) => {
    const inWindow = await openWindow(user);
    await user.click(inWindow.getAllByRole('button').at(-1)!);
    return vi.waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());
  },
});

readsInArabic('A pay that was simulated', {
  ...inArabic,
  open: async (user) => {
    const inWindow = await openWindow(user);
    await user.type(inWindow.getAllByRole('textbox')[0]!, '2000');
    await user.click(inWindow.getAllByRole('button').at(-1)!);
    return inWindow.findAllByRole('table');
  },
});
