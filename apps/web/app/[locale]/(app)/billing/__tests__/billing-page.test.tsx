import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { invoice, pageOf, partPaid, settled, totals } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import BillingPage from '../page';

const CLASSES = [
  { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CE1 B', level: 'CE1', schoolYear: '2026-2027' },
];

const ROUTES = {
  '/api/billing/stats': () => totals(),
  '/api/billing/invoices': () => pageOf([invoice(), partPaid({ id: 'inv-2' })]),
  '/api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
};

function open(routes: object = {}, searchParams: Record<string, string> = {}): string[] {
  const requested = fakeSchoolApi({ ...ROUTES, ...routes });
  renderScreen(<BillingPage searchParams={searchParams} />);
  return requested;
}

/** The search parameters of the last request for the list. */
function lastSearch(requested: string[]): Record<string, string> {
  const lists = requested.filter((url) => url.startsWith('/api/billing/invoices?'));
  return Object.fromEntries(new URL(lists.at(-1)!, 'http://school.test').searchParams);
}

const rows = async () => (await screen.findAllByRole('row')).slice(1);

describe('the invoices of a school', () => {
  beforeEach(() => signIn('SCHOOL_ADMIN'));
  afterEach(closeSchool);

  it('are listed with their number, their pupil, and what is left to pay', async () => {
    open();

    const [awaited, late] = await rows();
    expect(awaited).toHaveTextContent('2026-000123');
    expect(awaited).toHaveTextContent('Yasmine Ben Ali');
    expect(awaited).toHaveTextContent('CP A');
    expect(awaited).toHaveTextContent('31/10/2026');
    expect(within(awaited!).getAllByText(/^350,500\sTND$/)).toHaveLength(2);
    expect(awaited).toHaveTextContent('En attente');
    expect(within(late!).getByText(/^250,500\sTND$/)).toBeInTheDocument();
  });

  it('show both that one is late and that a part of it is paid', async () => {
    open();

    const [, late] = await rows();
    expect(late).toHaveTextContent('Payée en partie');
    expect(late).toHaveTextContent('En retard');
  });

  it('are found by the name of a pupil or by their number, among all of them', async () => {
    const requested = open();
    await rows();

    await userEvent.type(screen.getByRole('searchbox'), 'ben 000123');

    await waitFor(() => expect(lastSearch(requested)).toMatchObject({ search: 'ben 000123' }));
    expect(lastSearch(requested)).not.toHaveProperty('studentId');
  });

  it('are narrowed to a state, a class and a period', async () => {
    const requested = open();
    await rows();

    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'Payées en partie');
    await userEvent.selectOptions(screen.getByLabelText('Classe'), 'CE1 B (CE1)');
    await userEvent.type(screen.getByLabelText('Échéance à partir du'), '2026-10-01');
    await userEvent.type(
      screen.getByLabelText('Échéance jusqu’au'.replace('’', "'")),
      '2026-10-31',
    );

    await waitFor(() =>
      expect(lastSearch(requested)).toEqual({
        status: 'PARTIAL',
        classId: 'c2',
        from: '2026-10-01',
        to: '2026-10-31',
        page: '1',
        pageSize: '25',
      }),
    );
  });

  it('leave the choice of a class beside the others, not on a line of its own', async () => {
    open();

    expect(await screen.findByLabelText('Classe')).not.toHaveClass('w-full');
  });

  it('open on the late ones when the address asks for them', async () => {
    const requested = open({}, { status: 'OVERDUE' });
    await rows();

    expect(screen.getByLabelText('Statut')).toHaveValue('OVERDUE');
    expect(lastSearch(requested)).toMatchObject({ status: 'OVERDUE' });
  });

  it('do not take a state that does not exist from the address', async () => {
    const requested = open({}, { status: 'LATE' });
    await rows();

    expect(lastSearch(requested)).toEqual({ page: '1', pageSize: '25' });
  });

  it('are all counted, and the ones of the next page are one press away', async () => {
    const requested = open({ '/api/billing/invoices': () => pageOf([invoice()], 60) });

    expect(await screen.findByText('60 factures')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    await waitFor(() => expect(lastSearch(requested)).toMatchObject({ page: '2' }));
  });

  it('come back from the first page when the choice changes', async () => {
    const requested = open({ '/api/billing/invoices': () => pageOf([invoice()], 60) });
    await rows();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await waitFor(() => expect(lastSearch(requested)).toMatchObject({ page: '2' }));

    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'En retard');

    await waitFor(() =>
      expect(lastSearch(requested)).toMatchObject({ status: 'OVERDUE', page: '1' }),
    );
  });

  it('open one by one, and offer to record a payment while something is left to pay', async () => {
    open({
      '/api/billing/invoices': () =>
        pageOf([invoice(), settled({ id: 'inv-2', number: '2026-000124' })]),
    });

    const [awaited, paid] = await rows();
    expect(within(awaited!).getByRole('link', { name: /^Voir/ })).toHaveAttribute(
      'href',
      '/billing/inv-1',
    );
    expect(within(awaited!).getByRole('button', { name: /^Encaisser/ })).toBeInTheDocument();
    expect(within(paid!).queryByRole('button', { name: /^Encaisser/ })).toBeNull();
  });

  it('say what to do when nothing matches', async () => {
    const requested = open({ '/api/billing/invoices': () => pageOf([]) }, { status: 'PAID' });

    expect(await screen.findByText('Rien ne correspond à ce choix.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));

    await waitFor(() => expect(lastSearch(requested)).toEqual({ page: '1', pageSize: '25' }));
    expect(await screen.findByText('Aucune facture')).toBeInTheDocument();
  });

  it('say that they could not be loaded, and try again', async () => {
    let isDown = true;
    open({ '/api/billing/invoices': () => (isDown ? refuse(503) : pageOf([invoice()])) });
    const failure = await screen.findByText('Impossible de charger les factures.');
    isDown = false;

    await userEvent.click(
      within(failure.closest('[role="alert"]') as HTMLElement).getByRole('button'),
    );

    expect(await rows()).toHaveLength(1);
  });
});

describe('the totals above the invoices', () => {
  beforeEach(() => signIn('SCHOOL_ADMIN'));
  afterEach(closeSchool);

  it('are written to the thousandth of a dinar', async () => {
    open();

    const figures = await screen.findByRole('group', { name: 'Totaux des factures' });
    expect(await within(figures).findByText(/^1\s450,500\sTND$/)).toBeInTheDocument();
    expect(figures).toHaveTextContent('En retard');
    expect(figures).toHaveTextContent('2 factures');
  });

  it('are not zeros when they could not be loaded', async () => {
    open({ '/api/billing/stats': () => refuse(503) });

    expect(await screen.findByText('Impossible de charger les totaux.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\b0,000/);
  });
});

readsInArabic('the invoices of the direction', {
  role: 'SCHOOL_ADMIN',
  page: () => <BillingPage searchParams={{}} />,
  routes: {
    ...ROUTES,
    '/api/classes': () => ({
      items: [{ id: 'c1', name: 'السنة الأولى', level: 'السنة الأولى', schoolYear: '2026-2027' }],
      total: 1,
    }),
    '/api/billing/invoices': () =>
      pageOf([
        partPaid({
          studentName: 'ياسمين بن علي',
          className: 'السنة الأولى',
          title: 'معلوم أكتوبر',
        }),
      ]),
  },
});
