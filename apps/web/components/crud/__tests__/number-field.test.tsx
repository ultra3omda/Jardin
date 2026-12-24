import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { expect, it, vi } from 'vitest';

import { Form } from '@/components/ui/form';
import { NumberInput } from '@/components/ui/number-input';
import type { Locale } from '@/i18n';
import { inLocale } from '@/lib/test-utils/in-locale';

import { NumberField } from '../number-field';

interface Values {
  salary: number | null;
}

const LABEL = 'Salaire (TND)';

/** Opens a form on a salary; `send` receives what the form holds. */
function openForm(salary?: number, locale: Locale = 'fr') {
  const send = vi.fn();
  const Page = () => {
    const form = useForm<Values>({ defaultValues: { salary } });
    return (
      <Form {...form}>
        <form onSubmit={form.handleSubmit((values) => send(values.salary))}>
          <NumberField control={form.control} name="salary" label={LABEL} />
          <button type="submit">Envoyer</button>
          <button type="button" onClick={() => form.reset()}>
            Vider
          </button>
        </form>
      </Form>
    );
  };
  render(inLocale(<Page />, locale));
  return { send, user: userEvent.setup(), field: screen.getByLabelText(LABEL) };
}

it.each([
  ['with a comma', '1450,750', 1450.75],
  ['with a point', '1450.750', 1450.75],
  ['with a space between the thousands', '1 450,750', 1450.75],
  ['with the space that French numbers are written with', '1\u202f450,750', 1450.75],
  ['on an Arabic keyboard', '١٤٥٠٫٧٥٠', 1450.75],
  ['with the comma of Arabic texts', '١٤٥٠،٧٥٠', 1450.75],
  ['on a Persian keyboard', '۱۴۵۰', 1450],
  ['without the zero', ',5', 0.5],
  ['below zero', '-5', -5],
])('reads a number typed %s', async (_, typed, number) => {
  const { send, user, field } = openForm();

  await user.type(field, typed);
  await user.click(screen.getByRole('button', { name: 'Envoyer' }));

  expect(send).toHaveBeenCalledWith(number);
  expect(field).toHaveValue(typed);
});

it.each(['1.450,750', '1,450.750', 'mille', '12 TND'])(
  'does not guess what « %s » means',
  async (typed) => {
    const { send, user, field } = openForm();

    await user.type(field, typed);
    await user.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(send).toHaveBeenCalledWith(NaN);
    expect(field).toHaveValue(typed);
  },
);

it('holds nothing, not zero, once it is cleared', async () => {
  const { send, user, field } = openForm(980.75);
  expect(field).toHaveValue('980,75');

  await user.clear(field);
  await user.click(screen.getByRole('button', { name: 'Envoyer' }));

  expect(send).toHaveBeenCalledWith(null);
  expect(field).toHaveValue('');
});

it.each([
  ['fr', '37,5'],
  ['en', '37.5'],
  ['es', '37,5'],
  ['ar', '37,5'],
] as const)('is shown in %s as this language writes it', (locale, shown) => {
  expect(openForm(37.5, locale).field).toHaveValue(shown);
});

it('opens with the three decimals of an amount when it is told to', async () => {
  const send = vi.fn();
  const amount = <NumberInput aria-label="Montant" value={250.5} decimals={3} onChange={send} />;
  render(inLocale(amount, 'fr'));
  const field = screen.getByLabelText('Montant');
  expect(field).toHaveValue('250,500');

  await userEvent.type(field, '1');

  expect(send).toHaveBeenCalledWith(250.5001);
});

it('is emptied with its form', async () => {
  const { user, field } = openForm();

  await user.type(field, '90,125');
  await user.click(screen.getByRole('button', { name: 'Vider' }));

  expect(field).toHaveValue('');
});
