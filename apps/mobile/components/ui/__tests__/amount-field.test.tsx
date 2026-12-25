/** The field for money: what was read stands under what was typed, as soon as it could be misread. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { useState } from 'react';

import i18n from '@/lib/i18n';
import { formatAmount } from '@/lib/school/money';
import { render } from '@/lib/test-utils/render';
import { AmountField } from '../amount-field';

const LABEL = 'Montant';

function Field({ written = '', ...rest }: { written?: string; currency?: string; error?: string }) {
  const [value, setValue] = useState(written);
  return <AmountField label={LABEL} value={value} onChangeText={setValue} {...rest} />;
}

/** What is said besides the label. */
const under = (screen: Awaited<ReturnType<typeof render>>) =>
  screen.texts().filter((text) => text !== LABEL);

afterEach(() => i18n.changeLanguage('fr'));

it.each([
  ['en', '1,450', 1450],
  ['en', '1.450', 1.45],
  ['en', '1,450.500', 1450.5],
  ['fr', '1,450', 1.45],
  ['es', '1.450', 1450],
  ['ar', '1.450,500', 1450.5],
])('says in %s that « %s » is read as %d', async (language, typed, amount) => {
  await i18n.changeLanguage(language);
  const screen = await render(<Field />);

  await screen.type(LABEL, typed);

  expect(under(screen)).toEqual([formatAmount(amount)]);
});

it.each(['1450', '10,1234', ',', ''])('has nothing to say of « %s »', async (typed) => {
  const screen = await render(<Field />);

  await screen.type(LABEL, '12,5');
  await screen.type(LABEL, typed);

  expect(under(screen)).toEqual([]);
});

it('says nothing of an amount that nobody typed', async () => {
  const screen = await render(<Field written="60,500" />);
  expect(under(screen)).toEqual([]);

  await screen.type(LABEL, '60,50');

  expect(under(screen)).toEqual([formatAmount(60.5)]);
});

it('says it in the currency it is told, beside what is wrong with it', async () => {
  const screen = await render(<Field currency="EUR" error="Il reste moins à payer." />);

  await screen.type(LABEL, '12,5');

  expect(under(screen)).toEqual([formatAmount(12.5, 'EUR'), 'Il reste moins à payer.']);
});

it('shows how an amount is typed, in the language of the app', async () => {
  await i18n.changeLanguage('en');

  const screen = await render(<Field />);

  expect(screen.field(LABEL).props.placeholder).toBe('0.000');
});
