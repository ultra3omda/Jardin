'use client';

import type { ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';

import { USUAL_COUNTRIES, USUAL_LANGUAGES, countryName, languageName } from '@ecole-saas/shared';

import { FormField } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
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
  nameOf: (code: string) => string;
}) {
  const { codes, recorded, nameOf } = props;
  const isUsual = recorded === '' || recorded === undefined || codes.includes(recorded);
  return (
    <>
      <option value="">—</option>
      {(isUsual ? codes : [recorded, ...codes]).map((code) => (
        <option key={code} value={code}>
          {nameOf(code)}
        </option>
      ))}
    </>
  );
}

export function IdentityFields() {
  const { register, watch, errorOf } = useStudentFields();
  return (
    <FieldGrid>
      <FormField label="Prénom" error={errorOf('firstName')}>
        <Input required {...register('firstName')} />
      </FormField>
      <FormField label="Nom" error={errorOf('lastName')}>
        <Input required {...register('lastName')} />
      </FormField>
      <FormField label="Date de naissance" error={errorOf('dateOfBirth')}>
        <Input type="date" required {...register('dateOfBirth')} />
      </FormField>
      <FormField label="Sexe" error={errorOf('sex')}>
        <select required className={SELECT} {...register('sex')}>
          <option value="">—</option>
          <option value="F">Féminin</option>
          <option value="M">Masculin</option>
        </select>
      </FormField>
      <FormField label="Nationalité" error={errorOf('nationality')}>
        <select className={SELECT} {...register('nationality')}>
          <CodeOptions
            codes={USUAL_COUNTRIES}
            recorded={watch('nationality')}
            nameOf={countryName}
          />
        </select>
      </FormField>
      <FormField label="Langue maternelle" error={errorOf('motherTongue')}>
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
  const { register, errorOf } = useStudentFields();
  return (
    <FormField label="Scolarité antérieure" error={errorOf('previousSchooling')}>
      <textarea rows={3} className={TEXTAREA} {...register('previousSchooling')} />
    </FormField>
  );
}

export function HomeFields() {
  const { register, watch, errorOf } = useStudentFields();
  return (
    <FieldGrid>
      <FormField label="Frères et sœurs" error={errorOf('siblingsCount')}>
        <Input
          type="number"
          min={0}
          max={20}
          {...register('siblingsCount', { valueAsNumber: true })}
        />
      </FormField>
      <FormField label="Adresse" error={errorOf('addressLine')}>
        <Input {...register('addressLine')} />
      </FormField>
      <FormField label="Ville" error={errorOf('city')}>
        <Input {...register('city')} />
      </FormField>
      <FormField label="Code postal" error={errorOf('postalCode')}>
        <Input {...register('postalCode')} />
      </FormField>
      <FormField label="Pays" error={errorOf('country')}>
        <select className={SELECT} {...register('country')}>
          <CodeOptions codes={USUAL_COUNTRIES} recorded={watch('country')} nameOf={countryName} />
        </select>
      </FormField>
    </FieldGrid>
  );
}

export function HealthCard() {
  const { register, errorOf } = useStudentFields();
  const { student, teachers, class: className } = useSchoolTerms();
  return (
    <section className="space-y-4 rounded-lg border-2 border-ambre-300 bg-accent p-6 text-accent-foreground">
      <div>
        <h2 className="text-lg font-semibold">Santé</h2>
        <p className="text-sm">
          Allergies, traitements, contacts d’urgence. Ces notes sont lues par la direction, le
          personnel, les {teachers.toLowerCase()} de la {className.toLowerCase()} et les parents de
          l’{student.toLowerCase()}.
        </p>
      </div>
      <FormField label="Notes médicales" error={errorOf('medicalNotes')}>
        <textarea rows={4} className={TEXTAREA} {...register('medicalNotes')} />
      </FormField>
    </section>
  );
}
