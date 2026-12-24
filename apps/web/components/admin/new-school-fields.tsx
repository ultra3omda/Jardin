'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useFormContext } from 'react-hook-form';

import { FormField, FormSection } from '@/components/crud/form-page';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/api-error';
import { codeFromName } from '@/lib/school/school-code';
import { newSchoolSchema, type NewSchoolValues } from '@/lib/validation/tenant.schemas';

const TYPES = newSchoolSchema.shape.type.options;

/** Refusals about the code of the school. */
const CODE_REFUSALS = new Set(['SLUG_TAKEN', 'SLUG_RESERVED']);

export const EMPTY_SCHOOL: NewSchoolValues = {
  name: '',
  slug: '',
  type: 'PRIMARY_SCHOOL',
  adminFirstName: '',
  adminLastName: '',
  adminEmail: '',
};

/** Whether a refusal is to be said under the code, where it can be repaired. */
export const isAboutTheCode = (error: unknown): boolean =>
  error instanceof ApiError && CODE_REFUSALS.has(error.code ?? '');

/** The school and its director, asked the same way to the platform and to a sales agent. */
export function NewSchoolFields() {
  const t = useTranslations('schools');
  return (
    <>
      <FormSection legend={t('school')}>
        <SchoolFields />
      </FormSection>
      <FormSection legend={t('director')}>
        <DirectorFields />
      </FormSection>
    </>
  );
}

function SchoolFields() {
  const t = useTranslations('fields');
  const { register, setValue, formState } = useFormContext<NewSchoolValues>();
  const { errors, isSubmitted } = formState;
  /** The code follows the name until somebody writes their own. */
  const isCodeTheirs = useRef(false);

  function proposeCode(name: string) {
    if (isCodeTheirs.current) return;
    setValue('slug', codeFromName(name), { shouldValidate: isSubmitted });
  }

  const name = register('name', { onChange: (event) => proposeCode(event.target.value) });
  const code = register('slug', {
    onChange: (event) => {
      isCodeTheirs.current = event.target.value !== '';
    },
  });
  return (
    <>
      <FormField label={t('schoolName')} error={errors.name?.message}>
        <Input {...name} autoComplete="off" required />
      </FormField>
      <FormField label={t('schoolCode')} hint={t('schoolCodeHint')} error={errors.slug?.message}>
        <Input {...code} dir="ltr" autoCapitalize="none" spellCheck={false} required />
      </FormField>
      <FormField label={t('schoolType')} error={errors.type?.message}>
        <select {...register('type')} className={SELECT_CLASS}>
          {TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`schoolTypes.${type}`)}
            </option>
          ))}
        </select>
      </FormField>
    </>
  );
}

function DirectorFields() {
  const t = useTranslations('fields');
  const tSchools = useTranslations('schools');
  const { register, formState } = useFormContext<NewSchoolValues>();
  const { errors } = formState;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label={t('firstName')} error={errors.adminFirstName?.message}>
          <Input {...register('adminFirstName')} autoComplete="off" required />
        </FormField>
        <FormField label={t('lastName')} error={errors.adminLastName?.message}>
          <Input {...register('adminLastName')} autoComplete="off" required />
        </FormField>
      </div>
      <FormField
        label={t('email')}
        hint={tSchools('directorEmailHint')}
        error={errors.adminEmail?.message}
      >
        <Input {...register('adminEmail')} type="email" dir="ltr" autoComplete="off" required />
      </FormField>
    </>
  );
}
