/** What a school writes about its money is read as it was written, in one language or in two. */
import { screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ExpenseTable } from '@/app/[locale]/(app)/depenses/expense-table';
import SuppliersPage from '@/app/[locale]/(app)/fournisseurs/page';
import { TillHistory } from '@/components/till/till-history';
import { invoice, partPaid, payment } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { closure, expense, supplier } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Invoice } from '@/lib/api/billing';
import type { Closure, Expense } from '@/lib/api/cash-register';

import { InvoiceView } from '../invoice-view';
import { PaymentHistory } from '../payment-history';

/** As schools here write: a paragraph in each language. */
const TWO_LANGUAGES = 'Rendu par la grand-mère.\nأعادته الجدة.';
const notes = TWO_LANGUAGES;

const PLACES: [name: string, page: () => ReactElement][] = [
  [
    'an invoice',
    () => (
      <InvoiceView
        invoice={invoice({ notes }) as Invoice}
        back={{ href: '/billing', label: 'Factures' }}
        actions={null}
      />
    ),
  ],
  [
    'a payment',
    () => <PaymentHistory invoice={partPaid({ payments: [payment({ notes })] }) as Invoice} />,
  ],
  ['a till', () => <TillHistory till={closure({ notes }) as Closure} />],
  [
    'an expense',
    () => (
      <ExpenseTable
        expenses={[expense({ notes }) as Expense]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    ),
  ],
  [
    'a supplier',
    () => {
      fakeSchoolApi({ '/api/suppliers': () => [supplier({ notes })] });
      return <SuppliersPage />;
    },
  ],
];

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

it.each(PLACES)('the note of %s gives each paragraph its own direction', async (_, page) => {
  renderScreen(page());

  const note = await screen.findByText(/Rendu par la grand-mère/);

  expect(note.textContent).toBe(TWO_LANGUAGES);
  expect(note).toHaveAttribute('dir', 'auto');
  expect(note.className).toContain('[unicode-bidi:plaintext]');
});
