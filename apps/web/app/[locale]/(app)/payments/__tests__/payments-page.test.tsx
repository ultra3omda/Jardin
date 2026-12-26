import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { invoice, pageOf, partPaid, settled, totals } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import PaymentsPage from '../page';

const MINE = '/api/billing/my-invoices';

describe('the payments of a family', () => {
  beforeEach(() => signIn('PARENT'));
  afterEach(closeSchool);

  const figures = async () =>
    within(await screen.findByRole('group', { name: 'Totaux des factures' }));

  it('count what was paid and what is left, not whole invoices', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([partPaid(), settled({ id: 'inv-2' }), invoice({ id: 'inv-3' })]),
    });
    renderScreen(<PaymentsPage />);

    const shown = await figures();
    // 100 of the first one, and the whole second one.
    expect(shown.getByText(/^450,500\sTND$/)).toBeInTheDocument();
    // 250.500 of the first one, and the whole third one.
    expect(shown.getByText(/^601,000\sTND$/)).toBeInTheDocument();
    // Only the first one is late.
    expect(shown.getByText(/^250,500\sTND$/)).toBeInTheDocument();
  });

  it('leave out what was cancelled', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([invoice({ status: 'CANCELLED', balance: 0 })]),
    });
    renderScreen(<PaymentsPage />);

    // Nothing is owed: the page says so, instead of a sentence about zero dinars.
    expect(await screen.findByText('Tout est réglé')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Totaux des factures' })).toBeNull();
    expect(document.body).not.toHaveTextContent('Vous devez');
    expect(document.body).not.toHaveTextContent('Déjà payé');
    const row = screen.getByRole('listitem');
    expect(row).toHaveTextContent('Annulée');
    // What it was for, and not a debt of zero dinars.
    expect(within(row).getByText(/^350,500\sTND$/)).toBeInTheDocument();
    expect(row).not.toHaveTextContent('Reste à payer');
  });

  it('do not add what was cancelled to what is owed', async () => {
    fakeSchoolApi({
      [MINE]: () =>
        pageOf([invoice(), invoice({ id: 'inv-2', status: 'CANCELLED', balance: 0 })]),
    });
    renderScreen(<PaymentsPage />);

    const owed = await screen.findByRole('group', { name: 'Totaux des factures' });
    expect(owed.textContent?.replace(/\s/g, ' ')).toContain('Vous devez 350,500 TND.');
    // Both stay in sight: a cancelled one is not among those that are paid.
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Annulée')).toBeVisible();
    expect(screen.queryByText(/Déjà payée/)).toBeNull();
  });

  it('say beside each amount what it is: what is left, out of what when a part is paid', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([partPaid(), invoice({ id: 'inv-2' }), settled({ id: 'inv-3' })]),
    });
    renderScreen(<PaymentsPage />);

    const rows = await screen.findAllByRole('listitem');
    const [inPart, whole, paid] = rows.map((row) => row.textContent?.replace(/\s/g, ' '));
    expect(inPart).toContain('Reste à payer250,500 TND');
    expect(inPart).toContain('sur 350,500 TND');
    expect(whole).toContain('Reste à payer350,500 TND');
    expect(whole).not.toContain('sur 350,500 TND');
    // A paid one says what was paid: « 0,000 » would say nothing.
    expect(paid).toContain('350,500 TND');
    expect(paid).not.toContain('Reste à payer');
    expect(paid).not.toMatch(/(^|\D)0,000/);
    // The words are read by everyone, not only by a screen reader.
    expect(within(rows[0]).getByText('Reste à payer')).not.toHaveClass('sr-only');
  });

  it('still say how much was paid when nothing is left to pay', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([settled(), settled({ id: 'inv-2' })]),
    });
    renderScreen(<PaymentsPage />);

    const said = (await screen.findByText('Tout est réglé')).closest('[role="status"]')!;
    expect(said.textContent?.replace(/\s/g, ' ')).toContain('Déjà payé : 701,000 TND');
  });

  it('name the child and the number, and open the invoice', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([partPaid()]) });
    renderScreen(<PaymentsPage />);

    const card = within(await screen.findByRole('listitem'));
    expect(card.getByText(/Yasmine Ben Ali/)).toHaveTextContent('2026-000123');
    // The line itself opens the invoice: its title is the link, and no button stands on it.
    expect(card.getByRole('link', { name: 'Scolarité d’octobre' })).toHaveAttribute(
      'href',
      '/payments/inv-1',
    );
    expect(card.queryByRole('button')).toBeNull();
  });

  it('say in one sentence what is owed, the part that is late, and its first due day', async () => {
    fakeSchoolApi({
      [MINE]: () =>
        pageOf([
          partPaid({ dueDate: '2026-10-05T00:00:00.000Z' }),
          partPaid({ id: 'inv-2', dueDate: '2026-09-05T00:00:00.000Z' }),
          invoice({ id: 'inv-3' }),
        ]),
    });
    renderScreen(<PaymentsPage />);

    const owed = await screen.findByRole('group', { name: 'Totaux des factures' });
    expect(owed.textContent?.replace(/\s/g, ' ')).toContain(
      'Vous devez 851,500 TND, dont 501,000 TND en retard (première échéance le 05/09/2026).',
    );
    expect(owed.textContent?.replace(/\s/g, ' ')).toContain('Déjà payé : 200,000 TND');
  });

  it('name the due day of the one invoice that is late, which was not late that day', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([partPaid({ dueDate: '2026-09-05T00:00:00.000Z' })]),
    });
    renderScreen(<PaymentsPage />);

    const owed = await screen.findByRole('group', { name: 'Totaux des factures' });
    expect(owed.textContent?.replace(/\s/g, ' ')).toContain(
      'dont 250,500 TND en retard (échéance du 05/09/2026).',
    );
  });

  it('say what is owed without a word about lateness when nothing is late', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([invoice()]) });
    renderScreen(<PaymentsPage />);

    const owed = await screen.findByRole('group', { name: 'Totaux des factures' });
    expect(owed.textContent?.replace(/\s/g, ' ')).toContain('Vous devez 350,500 TND.');
    expect(owed).not.toHaveTextContent('en retard');
  });

  it('fold the paid ones under « Déjà payée », after what is left to pay', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([settled({ id: 'inv-2', title: 'Scolarité de septembre' }), invoice()]),
    });
    renderScreen(<PaymentsPage />);

    const folded = (await screen.findByText('Déjà payée (1)')).closest('details');
    expect(folded).not.toHaveAttribute('open');
    expect(within(folded!).getByRole('link', { name: 'Scolarité de septembre' })).toHaveAttribute(
      'href',
      '/payments/inv-2',
    );
    expect(within(folded!).queryByRole('link', { name: 'Scolarité d’octobre' })).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('say where to pay, instead of a button that does nothing', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([invoice()]) });
    renderScreen(<PaymentsPage />);

    expect(await screen.findByText(/réglez auprès de l'établissement/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /payer/i })).toBeNull();
  });

  it('say that there is nothing to pay', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([]) });
    renderScreen(<PaymentsPage />);

    expect(await screen.findByText('Aucune facture')).toBeInTheDocument();
    expect(screen.getByText('Rien à régler pour le moment.')).toBeInTheDocument();
  });

  it('are not zeros when they could not be loaded', async () => {
    fakeSchoolApi({ [MINE]: () => refuse(503) });
    renderScreen(<PaymentsPage />);

    expect(await screen.findByText('Impossible de charger les factures.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/0,000/);
  });
});

describe('the payments a direction waits for', () => {
  beforeEach(() => signIn('SCHOOL_ADMIN'));
  afterEach(closeSchool);

  it('open on the invoices that are not fully paid', async () => {
    const requested = fakeSchoolApi({
      '/api/billing/stats': () => totals(),
      '/api/billing/invoices': () => pageOf([partPaid()]),
      '/api/classes': () => ({ items: [], total: 0 }),
    });
    renderScreen(<PaymentsPage />);

    expect(await screen.findByRole('button', { name: /^Encaisser/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Statut')).toHaveValue('UNPAID');
    expect(requested).toContain('/api/billing/invoices?status=UNPAID&page=1&pageSize=25');
    expect(requested).not.toContain(MINE);
  });

  it('say that everything is paid', async () => {
    fakeSchoolApi({
      '/api/billing/stats': () => totals(),
      '/api/billing/invoices': () => pageOf([]),
      '/api/classes': () => ({ items: [], total: 0 }),
    });
    renderScreen(<PaymentsPage />);

    await waitFor(() =>
      expect(screen.getByText("Aucune facture n'attend de paiement.")).toBeInTheDocument(),
    );
  });
});

readsInArabic('the payments of a family', {
  role: 'PARENT',
  page: () => <PaymentsPage />,
  routes: {
    [MINE]: () => pageOf([partPaid({ studentName: 'ياسمين بن علي', title: 'معلوم أكتوبر' })]),
  },
});
