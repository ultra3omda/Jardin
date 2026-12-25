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

interface TextFieldProps<T extends FieldValues> extends Omit<InputProps, 'name' | 'value'> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint?: string;
  /** Told what is typed, besides the form. */
  onType?: (text: string) => void;
}

/** A line to fill in: its name, its hint, and what is wrong with it. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  onType,
  ...input
}: TextFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { value, onChange, ...field } }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              {...input}
              {...field}
              value={value ?? ''}
              onChange={(event) => {
                onChange(event);
                onType?.(event.target.value);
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
