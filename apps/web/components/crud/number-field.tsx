'use client';

import type { ReactNode } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input, type InputProps } from '@/components/ui/input';

interface Props<T extends FieldValues> extends Pick<
  InputProps,
  'min' | 'max' | 'step' | 'placeholder'
> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  required?: boolean;
  hint?: ReactNode;
}

/**
 * A field for a number. Left empty it is worth `null`, not zero, which nobody typed; nor
 * `undefined`, for which react-hook-form puts back the value the form opened with.
 */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  hint,
  ...input
}: Props<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { value, onChange, ...field } }) => (
        <FormItem required={required}>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              type="number"
              {...input}
              {...field}
              value={value ?? ''}
              onChange={({ target }) => onChange(target.value === '' ? null : target.valueAsNumber)}
            />
          </FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
