import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { line, pageOf, partPaid, payment } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import FamilyInvoicePage from '../page';

const MINE = '/api/billing/my-invoices';

/** The API does not tell a family who recorded a payment, what they noted, nor about the till. */
const theirs = (overrides: object = {}) => {
  const { recordedByName: _name, notes: _notes, isInTill: _till, ...received } = payment(overrides);
  return partPaid({ payments: [received] });
};

const open = (id = 'inv-1') => renderScreen(<FamilyInvoicePage params={{ id }} />);

describe('an invoice, for the family', () => {
  beforeEach(() => signIn('PARENT'));
  afterEach(closeSchool);

  it('says how each payment was made, in words', async () => {
    fakeSchoolApi({
      [MINE]: () => pageOf([theirs({ method: 'bank_transfer', reference: 'VIR-1' })]),
    });
    open();

    const received = await screen.findByRole('list', { name: 'Paiements reçus' });
    expect(received).toHaveTextContent('Virement');
    expect(received).not.toHaveTextContent('bank_transfer');
    expect(received).toHaveTextContent('Référence : VIR-1');
  });

  it('shows as it is a method that Klasso no longer offers', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([theirs({ method: 'Mandat postal' })]) });
    open();

    expect(await screen.findByText('Mandat postal')).toBeInTheDocument();
  });

  it('gives the receipt of each payment', async () => {
    const requested = fakeSchoolApi({ [MINE]: () => pageOf([theirs()]) });
    open();
    await userEvent.click(await screen.findByRole('button', { name: /^Télécharger le reçu/ }));

    await waitFor(() =>
      expect(requested).toContain('/api/billing/invoices/inv-1/payments/pay-1/receipt/pdf'),
    );
  });

  it('leaves the changes to the direction', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([theirs()]) });
    open();
    await screen.findByRole('heading', { level: 1 });

    for (const name of [/^Annuler/, /^Modifier/, /^Encaisser/]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it('says so when it is not one of theirs', async () => {
    fakeSchoolApi({ [MINE]: () => pageOf([theirs()]) });
    open('inv-of-others');

    expect(await screen.findByText('Facture introuvable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les factures' })).toHaveAttribute(
      'href',
      '/payments',
    );
  });
});

describe('the same address, for the direction', () => {
  beforeEach(() => signIn('SCHOOL_ADMIN'));
  afterEach(closeSchool);

  it('opens the invoice too', async () => {
    fakeSchoolApi({ '/api/billing/invoices/inv-1': () => partPaid() });
    open();

    expect(await screen.findByRole('button', { name: 'Encaisser un paiement' })).toBeEnabled();
  });
});

readsInArabic('an invoice, for the family', {
  role: 'PARENT',
  page: () => <FamilyInvoicePage params={{ id: 'inv-1' }} />,
  routes: {
    [MINE]: () =>
      pageOf([
        {
          ...theirs({ method: 'cheque', reference: '123' }),
          studentName: 'ياسمين بن علي',
          className: 'السنة الأولى',
          title: 'معلوم أكتوبر',
          items: [line({ label: 'معاليم الدراسة' })],
        },
      ]),
  },
});
