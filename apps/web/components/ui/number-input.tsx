'use client';

import { forwardRef, useState, type ChangeEvent } from 'react';

import { Input, type InputProps } from '@/components/ui/input';
import { useFormats } from '@/lib/i18n/use-formats';
import { readNumber } from '@/lib/ui/read-number';

export interface NumberInputProps extends Omit<InputProps, 'value' | 'onChange' | 'type'> {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
}

interface NumberText extends Pick<NumberInputProps, 'value' | 'onChange'> {
  read: (typed: string) => number | null;
  write: (value: number) => string;
}

/** What a field for a number shows: what was typed, as long as it is the number of the form. */
export function useNumberText({ value, onChange, read, write }: NumberText) {
  const [typed, setTyped] = useState('');
  const held = value ?? null;
  const isAsTyped = Object.is(read(typed), held);
  return {
    isTyped: isAsTyped && typed !== '',
    value: isAsTyped ? typed : held === null ? '' : write(held),
    onChange: ({ target }: ChangeEvent<HTMLInputElement>) => {
      setTyped(target.value);
      onChange(read(target.value));
    },
  };
}

/**
 * A field for a number; `AmountInput` is the one for money. Text for the browser: in English or in
 * Arabic, its own field for numbers drops the comma, and « 1450,750 » becomes 1450750.
 *
 * Left empty it is worth `null`, not zero, which nobody typed; nor `undefined`, for which
 * react-hook-form puts back the value the form opened with. `NaN` is not a number.
 */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(
  { value, onChange, ...input },
  ref,
) {
  const { mark } = useFormats();
  const text = useNumberText({ value, onChange, read: readNumber, write: mark });

  return (
    <Input
      ref={ref}
      inputMode="decimal"
      autoComplete="off"
      {...input}
      value={text.value}
      onChange={text.onChange}
    />
  );
});
