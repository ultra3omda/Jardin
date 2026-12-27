'use client';

import { USUAL_COUNTRIES, USUAL_LANGUAGES, countryName, languageName } from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Surface } from '@/components/ui/card';
import { TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import type { Locale } from '@/i18n';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { StudentFields } from '@/lib/validation/student.schemas';

/** One subject of the file. */
export function FormCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Surface asChild className="space-y-4">
      <section>
        <h2 className="text-lg font-semibold leading-[1.625rem] text-foreground">{title}</h2>
        {children}
      </section>
    </Surface>
  );
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>;
}

/** The fields both forms share, whatever else each of them asks. */
function useStudentFields() {
  const { register, watch, formState } = useFormContext<StudentFields>();
  return {
    register,
    watch,
    errorOf: (name: keyof StudentFields) => formState.errors[name]?.message,
  };
}

/** The usual codes, and the one recorded when it is not among them: opening a file loses nothing. */
function CodeOptions(props: {
  codes: string[];
  recorded: string;
  nameOf: (code: string, locale: Locale) => string;
}) {
  const { codes, recorded, nameOf } = props;
  const locale = useLocale();
  const isUsual = recorded === '' || recorded === undefined || codes.includes(recorded);
  return (
    <>
      <option value="">—</option>
      {(isUsual ? codes : [recorded, ...codes]).map((code) => (
        <option key={code} value={code}>
          {nameOf(code, locale)}
        </option>
      ))}
    </>
  );
}

export function IdentityFields() {
  const t = useTranslations('students');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const { register, watch, errorOf } = useStudentFields();
  return (
    <FieldGrid>
      <FormField label={tFields('firstName')} error={errorOf('firstName')}>
        <Input required {...register('firstName')} />
      </FormField>
      <FormField label={tFields('lastName')} error={errorOf('lastName')}>
        <Input required {...register('lastName')} />
      </FormField>
      <FormField label={t('birthDate')} error={errorOf('dateOfBirth')}>
        <Input type="date" required {...register('dateOfBirth')} />
      </FormField>
      <FormField label={t('sex')} error={errorOf('sex')}>
        <Select required {...register('sex')}>
          <option value="">{tCommon('choose')}</option>
          <option value="F">{t('sexes.F')}</option>
          <option value="M">{t('sexes.M')}</option>
        </Select>
      </FormField>
      <FormField label={t('nationality')} error={errorOf('nationality')}>
        <Select {...register('nationality')}>
          <CodeOptions
            codes={USUAL_COUNTRIES}
            recorded={watch('nationality')}
            nameOf={countryName}
          />
        </Select>
      </FormField>
      <FormField label={t('motherTongue')} error={errorOf('motherTongue')}>
        <Select {...register('motherTongue')}>
          <CodeOptions
            codes={USUAL_LANGUAGES}
            recorded={watch('motherTongue')}
            nameOf={languageName}
          />
        </Select>
      </FormField>
    </FieldGrid>
  );
}

export function PreviousSchoolingField() {
  const t = useTranslations('students');
  const { register, errorOf } = useStudentFields();
  return (
    <FormField label={t('previousSchooling')} error={errorOf('previousSchooling')}>
      <textarea rows={3} className={TEXTAREA_CLASS} {...register('previousSchooling')} />
    </FormField>
  );
}

export function HomeFields() {
  const t = useTranslations('students');
  const { register, watch, errorOf } = useStudentFields();
  return (
    <FieldGrid>
      <FormField label={t('siblings')} error={errorOf('siblingsCount')}>
        <Input
          type="number"
          min={0}
          max={20}
          {...register('siblingsCount', { valueAsNumber: true })}
        />
      </FormField>
      <FormField label={t('address')} error={errorOf('addressLine')}>
        <Input {...register('addressLine')} />
      </FormField>
      <FormField label={t('city')} error={errorOf('city')}>
        <Input {...register('city')} />
      </FormField>
      <FormField label={t('postcode')} error={errorOf('postalCode')}>
        <Input {...register('postalCode')} />
      </FormField>
      <FormField label={t('country')} error={errorOf('country')}>
        <Select {...register('country')}>
          <CodeOptions codes={USUAL_COUNTRIES} recorded={watch('country')} nameOf={countryName} />
        </Select>
      </FormField>
    </FieldGrid>
  );
}

export function HealthCard() {
  const t = useSchoolTexts('students');
  const { register, errorOf } = useStudentFields();
  return (
    <FormCard title={t('sections.health')}>
      {/* It was there with the form: nothing to interrupt a screen reader for. */}
      <Notice announce={false}>{t('medicalHint')}</Notice>
      <FormField label={t('medicalNotes')} error={errorOf('medicalNotes')}>
        <textarea rows={4} className={TEXTAREA_CLASS} {...register('medicalNotes')} />
      </FormField>
    </FormCard>
  );
}
