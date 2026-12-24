'use client';

import { useState, type ReactNode } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { readNumber } from '@/lib/ui/read-number';

interface Props<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  placeholder?: string;
}

const written = (number: number | null | undefined): string =>
  String(number ?? '').replace('.', ',');

/**
 * A field for a number. Text for the browser: in English or in Arabic, its own field for numbers
 * drops the comma, and « 1450,750 » becomes 1450750.
 *
 * Left empty it is worth `null`, not zero, which nobody typed; nor `undefined`, for which
 * react-hook-form puts back the value the form opened with. `NaN` is not a number.
 */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  hint,
  placeholder,
}: Props<T>) {
  // Shown as it was typed for as long as it is the number that the form holds.
  const [typed, setTyped] = useState('');

  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { value, onChange, ...field } }) => (
        <FormItem required={required}>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              inputMode="decimal"
              autoComplete="off"
              placeholder={placeholder}
              {...field}
              value={Object.is(readNumber(typed), value ?? null) ? typed : written(value)}
              onChange={({ target }) => {
                setTyped(target.value);
                onChange(readNumber(target.value));
              }}
            />
          </FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
