import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useFormContext } from 'react-hook-form';

import type { TenantType } from '@/lib/auth/types';
import { codeFromName } from '@/lib/school/school-code';
import type { RegisterFormValues } from '@/lib/validation/auth.schemas';

import { SelectField } from '../../_components/select-field';
import { TextField } from '../../_components/text-field';

const TYPES: TenantType[] = ['KINDERGARTEN', 'PRIMARY_SCHOOL', 'MIXED'];

/** The school to create, asked for only when the invitation leads into none. */
export function SchoolFields() {
  const t = useTranslations('fields');
  const { control, formState, setValue } = useFormContext<RegisterFormValues>();
  /** The code follows the name until somebody writes their own. */
  const isCodeTheirs = useRef(false);

  function proposeCode(name: string) {
    if (isCodeTheirs.current) return;
    setValue('tenant.slug', codeFromName(name), { shouldValidate: formState.isSubmitted });
  }

  return (
    <>
      <TextField
        control={control}
        name="tenant.name"
        label={t('schoolName')}
        autoComplete="organization"
        onType={proposeCode}
      />
      <TextField
        control={control}
        name="tenant.slug"
        label={t('schoolCode')}
        hint={t('schoolCodeHint')}
        dir="ltr"
        autoCapitalize="none"
        spellCheck={false}
        onType={(code) => {
          isCodeTheirs.current = code !== '';
        }}
      />
      <SelectField
        control={control}
        name="tenant.type"
        label={t('schoolType')}
        options={TYPES.map((type) => ({ value: type, label: t(`schoolTypes.${type}`) }))}
      />
    </>
  );
}
