/** Under an amount stands what it was read as: « 1,450 » is not worth the same in every language. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { AmountInput } from '@/components/ui/amount-input';
import type { Locale } from '@/i18n';
import { inLocale } from '@/lib/test-utils/in-locale';

/** Spaces that never break and marks of direction look the same as the plain text. */
const plain = (text: string | null) =>
  text?.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200e\u200f]/g, '');

function open(locale: Locale, opensOn: number | null = null, currency?: string) {
  const Field = () => {
    const [amount, setAmount] = useState(opensOn);
    return (
      <AmountInput aria-label="Montant" value={amount} onChange={setAmount} currency={currency} />
    );
  };
  render(inLocale(<Field />, locale));
  const field = screen.getByLabelText('Montant');
  return { field, readAs: () => plain(screen.getByRole('status').textContent) };
}

it.each<[Locale, string, string]>([
  ['fr', '1 450', '1 450,000 TND'],
  ['fr', '1,450', '1,450 TND'],
  ['en', '1,450', 'TND 1,450.000'],
  ['en', '1.450', 'TND 1.450'],
  ['es', '12.345', '12.345,000 TND'],
  ['ar', '1.450', '1.450,000 د.ت.'],
])('in %s, « %s » is said to be %s', async (locale, typed, amount) => {
  const { field, readAs } = open(locale);
  await userEvent.type(field, typed);

  expect(field).toHaveValue(typed);
  expect(readAs()).toBe(amount);
  expect(field).toHaveAttribute('aria-describedby', screen.getByRole('status').id);
});

it('is said in the currency it is paid in', async () => {
  const { field, readAs } = open('fr', null, 'EUR');
  await userEvent.type(field, '12,5');

  expect(readAs()).toBe('12,50 €');
});

it.each(['1450', 'mille', '10,1234', '12,,5', ''])(
  'nothing is said under « %s »: there is no doubt, or no amount',
  async (typed) => {
    const { field, readAs } = open('fr');
    await userEvent.type(field, `1,5{Backspace}{Backspace}{Backspace}${typed}`);

    expect(field).toHaveValue(typed);
    expect(readAs()).toBe('');
    expect(field).not.toHaveAttribute('aria-describedby');
  },
);

it('nothing is said under the amount that the page wrote itself, with its three decimals', () => {
  const { field, readAs } = open('en', 1250.5);

  expect(field).toHaveValue('1250.500');
  expect(readAs()).toBe('');
});
