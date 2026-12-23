'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { SCHOOL_TYPE_LABELS, SCHOOL_TYPES } from '@/components/admin/school-types';
import { FormField, FormPage, FormSection } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import { createTenant } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { createTenantSchema, type CreateTenantFormValues } from '@/lib/validation/tenant.schemas';

import { SchoolCreated } from './school-created';

const EMPTY: CreateTenantFormValues = {
  name: '',
  slug: '',
  type: 'PRIMARY_SCHOOL',
  locale: 'fr',
  adminFirstName: '',
  adminLastName: '',
  adminEmail: '',
  primaryColor: '',
  sendInviteEmail: true,
};

/** Each language under its own name. */
const LOCALES: Record<CreateTenantFormValues['locale'], string> = {
  fr: 'Français',
  ar: 'العربية',
  en: 'English',
  es: 'Español',
};

const SELECT_CLASS = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export function CreateTenantForm() {
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const form = useForm<CreateTenantFormValues>({
    resolver: zodResolver(createTenantSchema),
    defaultValues: EMPTY,
  });
  const creation = useMutation({
    mutationFn: (values: CreateTenantFormValues) => createTenant(requireToken(accessToken), values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] }),
  });

  if (creation.isSuccess) {
    return (
      <SchoolCreated
        response={creation.data}
        email={creation.variables.adminEmail}
        wantsEmail={creation.variables.sendInviteEmail}
        onCreateAnother={() => {
          form.reset(EMPTY);
          creation.reset();
        }}
      />
    );
  }

  const { errors } = form.formState;
  return (
    <FormPage
      title="Nouvelle école"
      description="Son directeur recevra une invitation pour choisir son mot de passe et l'ouvrir."
      onSubmit={form.handleSubmit((values) => creation.mutate(values))}
      submitting={creation.isPending}
      error={creation.error && errorMessage(creation.error)}
      submitLabel="Créer l'école"
      cancelHref="/admin/tenants"
    >
      <FormSection legend="École">
        <FormField label="Nom de l'école" error={errors.name?.message}>
          <Input {...form.register('name')} placeholder="École Les Jasmins" required />
        </FormField>
        <FormField
          label="Identifiant"
          hint="Il figure dans l'adresse de connexion et sert de code école dans l'application. Lettres minuscules, chiffres et tirets."
          error={errors.slug?.message}
        >
          <Input {...form.register('slug')} placeholder="les-jasmins" dir="ltr" required />
        </FormField>
        <FormField label="Type d'établissement" error={errors.type?.message}>
          <select {...form.register('type')} className={SELECT_CLASS}>
            {SCHOOL_TYPES.map((type) => (
              <option key={type} value={type}>
                {SCHOOL_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Langue par défaut" error={errors.locale?.message}>
          <select {...form.register('locale')} className={SELECT_CLASS}>
            {Object.entries(LOCALES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Couleur principale (optionnel)"
          hint="Le directeur pourra la changer dans Paramètres, Apparence."
          error={errors.primaryColor?.message}
        >
          <Input {...form.register('primaryColor')} placeholder="#0b7375" dir="ltr" />
        </FormField>
      </FormSection>
      <FormSection legend="Directeur">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Prénom" error={errors.adminFirstName?.message}>
            <Input {...form.register('adminFirstName')} autoComplete="off" required />
          </FormField>
          <FormField label="Nom" error={errors.adminLastName?.message}>
            <Input {...form.register('adminLastName')} autoComplete="off" required />
          </FormField>
        </div>
        <FormField label="Adresse e-mail" error={errors.adminEmail?.message}>
          <Input
            {...form.register('adminEmail')}
            type="email"
            dir="ltr"
            autoComplete="off"
            required
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register('sendInviteEmail')} />
          Envoyer l&apos;invitation par e-mail dès la création
        </label>
      </FormSection>
    </FormPage>
  );
}
