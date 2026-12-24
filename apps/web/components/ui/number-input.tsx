'use client';

import { forwardRef, useState } from 'react';

import { Input, type InputProps } from '@/components/ui/input';
import { useFormats } from '@/lib/i18n/use-formats';
import { readNumber } from '@/lib/ui/read-number';

interface NumberInputProps extends Omit<InputProps, 'value' | 'onChange' | 'type'> {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  /** How many of them the number opens with: an amount reads « 250,500 ». As few as it has if not. */
  decimals?: number;
}

/**
 * A field for a number. Text for the browser: in English or in Arabic, its own field for numbers
 * drops the comma, and « 1450,750 » becomes 1450750.
 *
 * Left empty it is worth `null`, not zero, which nobody typed; nor `undefined`, for which
 * react-hook-form puts back the value the form opened with. `NaN` is not a number.
 */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(
  { value, onChange, decimals, ...input },
  ref,
) {
  const { mark } = useFormats();
  // Shown as it was typed for as long as it is the number that the form holds.
  const [typed, setTyped] = useState('');
  const held = value ?? null;
  const written = held === null ? '' : mark(held, decimals);

  return (
    <Input
      ref={ref}
      inputMode="decimal"
      autoComplete="off"
      {...input}
      value={Object.is(readNumber(typed), held) ? typed : written}
      onChange={({ target }) => {
        setTyped(target.value);
        onChange(readNumber(target.value));
      }}
    />
  );
});
