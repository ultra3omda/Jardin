'use client';

import type { ReactElement, ReactNode } from 'react';
import type { ControllerRenderProps } from 'react-hook-form';

import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-styles';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input, type InputProps } from '@/components/ui/input';

/** The common fields of a form, inside `<Form>`: label, control, hint, and what is wrong with it. */
interface FieldProps {
  name: string;
  label: string;
  hint?: ReactNode;
  required?: boolean;
}

function Labelled({
  name,
  label,
  hint,
  required,
  control,
}: FieldProps & { control: (field: ControllerRenderProps) => ReactElement }) {
  return (
    <FormField
      name={name}
      render={({ field }) => (
        <FormItem required={required}>
          <FormLabel>{label}</FormLabel>
          <FormControl>{control(field)}</FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

type TextFieldProps = FieldProps & Pick<InputProps, 'type' | 'max' | 'maxLength' | 'placeholder'>;

export function TextField({ name, label, hint, required, ...input }: TextFieldProps) {
  return (
    <Labelled
      {...{ name, label, hint, required }}
      control={(field) => <Input {...input} {...field} />}
    />
  );
}

/**
 * An amount, typed with a comma or a point, to be read with `amountField`. Not a field of
 * numbers: those of the browser give nothing at all for « 10,5 », or lose the comma.
 */
export function AmountField(props: FieldProps) {
  return (
    <Labelled
      {...props}
      control={(field) => <Input inputMode="decimal" autoComplete="off" {...field} />}
    />
  );
}

export function LongTextField({ maxLength, ...props }: FieldProps & { maxLength: number }) {
  return (
    <Labelled
      {...props}
      control={(field) => (
        <textarea
          rows={3}
          maxLength={maxLength}
          // Runs the way it is written, French or Arabic.
          dir="auto"
          className={TEXTAREA_CLASS}
          {...field}
        />
      )}
    />
  );
}

/** One of a few choices, given as options. */
export function SelectField({ children, ...props }: FieldProps & { children: ReactNode }) {
  return (
    <Labelled
      {...props}
      control={(field) => (
        <select className={SELECT_CLASS} {...field}>
          {children}
        </select>
      )}
    />
  );
}
