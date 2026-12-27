import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { invoice, pageOf, partPaid, settled, totals } from '@/lib/api/__tests__/fake-invoices';
import { router } from '@/lib/api/__tests__/fake-navigation';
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
    expect(awaited).toHaveTextContent('À régler');
    expect(within(late!).getByText(/^250,500\sTND$/)).toBeInTheDocument();
  });

  it('without a number say so in the name of their link too, with what they are for', async () => {
    open({ '/api/billing/invoices': () => pageOf([invoice({ number: null })]) });

    const [row] = await rows();
    const link = within(row!).getByRole('link', {
      name: 'Voir : Sans numéro, Scolarité d’octobre',
    });
    expect(link).toHaveTextContent('Sans numéro');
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
    // The link is the number of the invoice, the one stop of the row for the keyboard: the row
    // itself is not a second one, and a click anywhere on it opens the same page.
    expect(within(awaited!).getByRole('link')).toHaveTextContent('2026-000123');
    expect(within(awaited!).getByRole('link')).toHaveAccessibleName('Voir : 2026-000123');
    expect(awaited).not.toHaveAttribute('tabindex');
    expect(within(paid!).getByRole('link', { name: 'Voir : 2026-000124' })).toHaveAttribute(
      'href',
      '/billing/inv-2',
    );
    router.push.mockClear();
    await userEvent.click(within(awaited!).getByText('Yasmine Ben Ali'));
    expect(router.push.mock.calls).toEqual([['/billing/inv-1']]);

    expect(within(awaited!).getByRole('button', { name: /^Encaisser/ })).toBeInTheDocument();
    expect(within(paid!).queryByRole('button', { name: /^Encaisser/ })).toBeNull();
  });

  it('keep « Encaisser » a button of its own: it records a payment and opens no page', async () => {
    open();
    const [awaited] = await rows();
    router.push.mockClear();

    await userEvent.click(within(awaited!).getByRole('button', { name: /^Encaisser/ }));

    expect(await screen.findByRole('dialog')).toHaveTextContent('Encaisser un paiement');
    expect(router.push).not.toHaveBeenCalled();
    // One action on a row, and only where something is left to pay.
    expect(within(awaited!).getAllByRole('button')).toHaveLength(1);
  });

  it('show each state with the shape and the colour of what it means', async () => {
    open({
      '/api/billing/invoices': () =>
        pageOf([
          invoice(),
          partPaid({ id: 'inv-2' }),
          settled({ id: 'inv-3' }),
          invoice({ id: 'inv-4', status: 'CANCELLED', balance: 0 }),
        ]),
    });

    const [awaited, late, paid, cancelled] = await rows();
    // Under the number on a phone, in its column on a wide screen: the same chip.
    const chip = (row: HTMLElement | undefined, word: string) =>
      within(row!).getAllByText(word)[0]!;
    const meaningOf = (row: HTMLElement | undefined, word: string) =>
      chip(row, word).getAttribute('data-status');
    expect(meaningOf(awaited, 'À régler')).toBe('info');
    expect(meaningOf(late, 'Payée en partie')).toBe('caution');
    expect(meaningOf(late, 'En retard')).toBe('negative');
    expect(meaningOf(paid, 'Payée')).toBe('positive');
    expect(meaningOf(cancelled, 'Annulée')).toBe('neutral');
    // A shape goes with each word: the colour never speaks alone.
    expect(chip(late, 'En retard').querySelector('svg')).not.toBeNull();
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

  it('lead to the late invoices, and to them alone, from the figure of what is late', async () => {
    const requested = open();
    const figures = await screen.findByRole('group', { name: 'Totaux des factures' });
    await userEvent.type(screen.getByRole('searchbox'), 'ben');
    await waitFor(() => expect(lastSearch(requested)).toMatchObject({ search: 'ben' }));

    await userEvent.click(
      within(figures).getByRole('button', {
        name: '2 factures en retard, les afficher dans la liste',
      }),
    );

    // The list adds up to the figure: nothing else narrows it any more.
    await waitFor(() =>
      expect(lastSearch(requested)).toEqual({ status: 'OVERDUE', page: '1', pageSize: '25' }),
    );
    expect(screen.getByLabelText('Statut')).toHaveValue('OVERDUE');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    // The other figures have no list that adds up to them: they are only read.
    expect(within(figures).getAllByRole('button')).toHaveLength(1);
  });

  it('ask for nothing when no invoice is late', async () => {
    open({ '/api/billing/stats': () => totals({ totalOverdue: 0, overdueCount: 0 }) });

    const figures = await screen.findByRole('group', { name: 'Totaux des factures' });
    expect(within(figures).queryByRole('button')).toBeNull();
    // Only the signs of the cards: no shape that says something is wrong.
    expect(figures.querySelector('.text-negative')).toBeNull();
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
