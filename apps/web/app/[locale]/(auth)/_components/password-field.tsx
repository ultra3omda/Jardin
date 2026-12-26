'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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

interface PasswordFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint?: string;
  /** Tells the password manager whether to fill in a password or to propose one. */
  autoComplete: 'current-password' | 'new-password';
}

/** A password, hidden while it is typed unless somebody asks to see it. */
export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  autoComplete,
}: PasswordFieldProps<T>) {
  const t = useTranslations('auth');
  const [isShown, setIsShown] = useState(false);
  const Icon = isShown ? EyeOff : Eye;

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className="relative">
            <FormControl>
              <Input
                type={isShown ? 'text' : 'password'}
                autoComplete={autoComplete}
                className="pe-11"
                {...field}
              />
            </FormControl>
            <button
              type="button"
              onClick={() => setIsShown((shown) => !shown)}
              aria-label={t(isShown ? 'hidePassword' : 'showPassword')}
              className="absolute end-0 top-0 flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
