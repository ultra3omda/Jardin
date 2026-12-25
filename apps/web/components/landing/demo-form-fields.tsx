'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';

import {
  STUDENTS_COUNT_RANGES,
  STUDENTS_COUNT_TEXTS,
  type StudentsCountRange,
} from '@/lib/school/students-count';
import type { DemoRequestFormValues } from '@/lib/validation/demo-request.schemas';
import { DemoFormField } from './demo-form-field';

const DEFAULT_STUDENTS_COUNT: StudentsCountRange = '50-200';

/** Addresses and numbers are typed left to right, in Arabic too. */
const LTR_VALUE = { dir: 'ltr' } as const;

export function DemoFormFields({ form }: { form: UseFormReturn<DemoRequestFormValues> }) {
  const t = useTranslations('landing.demoForm');
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <DemoFormField form={form} name="firstName" isRequired>
          {(control) => <input {...control} autoComplete="given-name" />}
        </DemoFormField>
        <DemoFormField form={form} name="lastName" isRequired>
          {(control) => <input {...control} autoComplete="family-name" />}
        </DemoFormField>
      </div>
      <DemoFormField form={form} name="email" isRequired>
        {(control) => <input {...control} {...LTR_VALUE} type="email" autoComplete="email" />}
      </DemoFormField>
      <DemoFormField form={form} name="phone">
        {(control) => <input {...control} {...LTR_VALUE} type="tel" autoComplete="tel" />}
      </DemoFormField>
      <DemoFormField form={form} name="schoolName" isRequired>
        {(control) => <input {...control} autoComplete="organization" />}
      </DemoFormField>
      <DemoFormField form={form} name="studentsCount" isRequired>
        {(control) => (
          <select {...control} defaultValue={DEFAULT_STUDENTS_COUNT}>
            {STUDENTS_COUNT_RANGES.map((range) => (
              <option key={range} value={range}>
                {t(`studentsCountOptions.${STUDENTS_COUNT_TEXTS[range]}`)}
              </option>
            ))}
          </select>
        )}
      </DemoFormField>
      <DemoFormField form={form} name="message">
        {(control) => <textarea {...control} rows={4} />}
      </DemoFormField>
      {/* Trap: only a robot fills in a field nobody can see. */}
      <div className="sr-only" aria-hidden="true">
        <DemoFormField form={form} name="website">
          {(control) => <input {...control} tabIndex={-1} autoComplete="off" />}
        </DemoFormField>
      </div>
    </>
  );
}
