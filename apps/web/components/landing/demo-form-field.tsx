'use client';

import { useTranslations, type Messages } from 'next-intl';
import type { ReactNode } from 'react';
import type { UseFormReturn, UseFormRegisterReturn } from 'react-hook-form';

import type { DemoRequestFormValues } from '@/lib/validation/demo-request.schemas';

type FieldName = keyof DemoRequestFormValues;
type FieldError = keyof Messages['landing']['demoForm']['fieldErrors'];

interface ControlProps extends UseFormRegisterReturn {
  id: string;
  required: boolean;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface DemoFormFieldProps {
  form: UseFormReturn<DemoRequestFormValues>;
  name: FieldName;
  isRequired?: boolean;
  children: (control: ControlProps) => ReactNode;
}

/**
 * Label, control and error message of one field, tied together for screen readers. The control
 * is one of the application (`Input`, `Select`): the form of the public site looks like the
 * forms a school will fill in afterwards.
 */
export function DemoFormField({ form, name, isRequired = false, children }: DemoFormFieldProps) {
  const t = useTranslations('landing.demoForm');
  const errorKey = form.formState.errors[name]?.message as FieldError | undefined;
  const errorId = `${name}-error`;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-foreground">
        {t(`fields.${name}`)}
        {isRequired && <span aria-hidden="true"> *</span>}
      </label>
      {children({
        ...form.register(name),
        id: name,
        required: isRequired,
        'aria-invalid': Boolean(errorKey),
        'aria-describedby': errorKey ? errorId : undefined,
      })}
      {errorKey && (
        <p id={errorId} className="mt-1.5 text-sm text-negative">
          {t(`fieldErrors.${errorKey}`)}
        </p>
      )}
    </div>
  );
}
