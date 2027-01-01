'use client';

import { useTranslations } from 'next-intl';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { SelectField } from '@/components/crud/form-fields';
import { NumberField } from '@/components/crud/number-field';

const CHILDREN = ['dependentChildren', 'studentChildren', 'disabledChildren'] as const;

/** What the tax looks at in a family, in a form that names its fields as the legal file does. */
export function FamilyFields<T extends FieldValues>({ control }: { control: Control<T> }) {
  const t = useTranslations('legalFiles');
  return (
    <>
      <YesOrNoField name="isHeadOfFamily" label={t('fields.isHeadOfFamily')} />
      {CHILDREN.map((name) => (
        <NumberField
          key={name}
          control={control}
          name={name as FieldPath<T>}
          label={t(`fields.${name}`)}
          hint={t(`hints.${name}`)}
        />
      ))}
    </>
  );
}

export function YesOrNoField({ name, label }: { name: string; label: string }) {
  const t = useTranslations('legalFiles');
  return (
    <SelectField name={name} label={label}>
      <option value="no">{t('no')}</option>
      <option value="yes">{t('yes')}</option>
    </SelectField>
  );
}

export function TaxRegimeField() {
  const t = useTranslations('legalFiles');
  return (
    <SelectField name="taxRegime" label={t('fields.taxRegime')} hint={t('hints.taxRegime')}>
      <option value="SCALE">{t('taxRegimes.SCALE')}</option>
      <option value="FLAT_15">{t('taxRegimes.FLAT_15')}</option>
    </SelectField>
  );
}
