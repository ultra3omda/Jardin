'use client';

import { USUAL_COUNTRIES, USUAL_LANGUAGES, countryName, languageName } from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import type { Locale } from '@/i18n';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { StudentFields } from '@/lib/validation/student.schemas';

export const SELECT =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const TEXTAREA =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

/** One subject of the file. */
export function FormCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border bg-card p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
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
        <select required className={SELECT} {...register('sex')}>
          <option value="">{tCommon('choose')}</option>
          <option value="F">{t('sexes.F')}</option>
          <option value="M">{t('sexes.M')}</option>
        </select>
      </FormField>
      <FormField label={t('nationality')} error={errorOf('nationality')}>
        <select className={SELECT} {...register('nationality')}>
          <CodeOptions
            codes={USUAL_COUNTRIES}
            recorded={watch('nationality')}
            nameOf={countryName}
          />
        </select>
      </FormField>
      <FormField label={t('motherTongue')} error={errorOf('motherTongue')}>
        <select className={SELECT} {...register('motherTongue')}>
          <CodeOptions
            codes={USUAL_LANGUAGES}
            recorded={watch('motherTongue')}
            nameOf={languageName}
          />
        </select>
      </FormField>
    </FieldGrid>
  );
}

export function PreviousSchoolingField() {
  const t = useTranslations('students');
  const { register, errorOf } = useStudentFields();
  return (
    <FormField label={t('previousSchooling')} error={errorOf('previousSchooling')}>
      <textarea rows={3} className={TEXTAREA} {...register('previousSchooling')} />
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
        <select className={SELECT} {...register('country')}>
          <CodeOptions codes={USUAL_COUNTRIES} recorded={watch('country')} nameOf={countryName} />
        </select>
      </FormField>
    </FieldGrid>
  );
}

export function HealthCard() {
  const t = useSchoolTexts('students');
  const { register, errorOf } = useStudentFields();
  return (
    <section className="space-y-4 rounded-lg border-2 border-caution-dot/40 bg-caution-soft p-6 text-accent-foreground">
      <div>
        <h2 className="text-lg font-semibold">{t('sections.health')}</h2>
        <p className="text-sm">{t('medicalHint')}</p>
      </div>
      <FormField label={t('medicalNotes')} error={errorOf('medicalNotes')}>
        <textarea rows={4} className={TEXTAREA} {...register('medicalNotes')} />
      </FormField>
    </section>
  );
}
