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
  className: string;
}

interface DemoFormFieldProps {
  form: UseFormReturn<DemoRequestFormValues>;
  name: FieldName;
  isRequired?: boolean;
  children: (control: ControlProps) => ReactNode;
}

const CONTROL_CLASS =
  'mt-1 min-h-11 w-full rounded-md border border-ink-faded bg-white px-3 py-2 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-deep aria-[invalid=true]:border-rose-700 rtl:text-right';

/** Label, control and error message of one field, tied together for screen readers. */
export function DemoFormField({ form, name, isRequired = false, children }: DemoFormFieldProps) {
  const t = useTranslations('landing.demoForm');
  const errorKey = form.formState.errors[name]?.message as FieldError | undefined;
  const errorId = `${name}-error`;
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium text-ink">
        {t(`fields.${name}`)}
        {isRequired && <span aria-hidden="true"> *</span>}
      </label>
      {children({
        ...form.register(name),
        id: name,
        required: isRequired,
        'aria-invalid': Boolean(errorKey),
        'aria-describedby': errorKey ? errorId : undefined,
        className: CONTROL_CLASS,
      })}
      {errorKey && (
        <p id={errorId} className="mt-1 text-sm text-rose-700">
          {t(`fieldErrors.${errorKey}`)}
        </p>
      )}
    </div>
  );
}
