/** FormField is the text input of every write form: marks, invoices, cash register… */
import { useState } from 'react';
import type { KeyboardTypeOptions } from 'react-native';
import { FormField } from '@klasso/ui-mobile';
import { render } from '@/lib/test-utils/render';

function Field({ keyboardType }: { keyboardType?: KeyboardTypeOptions }) {
  const [value, setValue] = useState('');
  return (
    <FormField label="Montant" value={value} onChangeText={setValue} keyboardType={keyboardType} />
  );
}

it('reads a decimal comma as a decimal point, never as nothing', async () => {
  const screen = await render(<Field keyboardType="decimal-pad" />);

  await screen.type('Montant', '150,500');

  expect(screen.field('Montant').props.value).toBe('150.500');
});

it('leaves ordinary text alone', async () => {
  const screen = await render(<Field />);

  await screen.type('Montant', 'Cantine, avril');

  expect(screen.field('Montant').props.value).toBe('Cantine, avril');
});
