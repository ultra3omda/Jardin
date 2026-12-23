'use client';

import { useFormContext } from 'react-hook-form';

import { SCHOOL_TYPE_LABELS, SCHOOL_TYPES } from '@/components/admin/school-types';
import { FormField, FormSection } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import type { NewSchoolValues } from '@/lib/validation/tenant.schemas';

export const SELECT_CLASS = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export const EMPTY_SCHOOL: NewSchoolValues = {
  name: '',
  slug: '',
  type: 'PRIMARY_SCHOOL',
  adminFirstName: '',
  adminLastName: '',
  adminEmail: '',
};

/** The school and its director, asked the same way to the platform and to a sales agent. */
export function NewSchoolFields() {
  const {
    register,
    formState: { errors },
  } = useFormContext<NewSchoolValues>();
  return (
    <>
      <FormSection legend="École">
        <FormField label="Nom de l'école" error={errors.name?.message}>
          <Input {...register('name')} placeholder="École Les Jasmins" required />
        </FormField>
        <FormField
          label="Identifiant"
          hint="Il figure dans l'adresse de connexion et sert de code école dans l'application. Lettres minuscules, chiffres et tirets."
          error={errors.slug?.message}
        >
          <Input {...register('slug')} placeholder="les-jasmins" dir="ltr" required />
        </FormField>
        <FormField label="Type d'établissement" error={errors.type?.message}>
          <select {...register('type')} className={SELECT_CLASS}>
            {SCHOOL_TYPES.map((type) => (
              <option key={type} value={type}>
                {SCHOOL_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </FormField>
      </FormSection>
      <FormSection legend="Directeur">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Prénom" error={errors.adminFirstName?.message}>
            <Input {...register('adminFirstName')} autoComplete="off" required />
          </FormField>
          <FormField label="Nom" error={errors.adminLastName?.message}>
            <Input {...register('adminLastName')} autoComplete="off" required />
          </FormField>
        </div>
        <FormField
          label="Adresse e-mail"
          hint="L'invitation à diriger l'école y sera envoyée."
          error={errors.adminEmail?.message}
        >
          <Input {...register('adminEmail')} type="email" dir="ltr" autoComplete="off" required />
        </FormField>
      </FormSection>
    </>
  );
}
