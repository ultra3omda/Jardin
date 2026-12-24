import type { Control, FieldPath } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input, type InputProps } from '@/components/ui/input';
import type { RegisterFormValues } from '@/lib/validation/auth.schemas';

interface TextFieldProps extends Omit<InputProps, 'name'> {
  control: Control<RegisterFormValues>;
  name: FieldPath<RegisterFormValues>;
  label: string;
  hint?: string;
}

export function TextField({ control, name, label, hint, ...input }: TextFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { value, ...field } }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input value={typeof value === 'string' ? value : ''} {...input} {...field} />
          </FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
