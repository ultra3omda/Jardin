'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import {
  EMPTY_SCHOOL,
  isAboutTheCode,
  NewSchoolFields,
} from '@/components/admin/new-school-fields';
import { InvitationNews, SchoolCreated } from '@/components/admin/school-created';
import { FormField, FormPage, FormSection } from '@/components/crud/form-page';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { createTenant, type CreateTenantResponse } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { createTenantSchema, type CreateTenantFormValues } from '@/lib/validation/tenant.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const EMPTY: CreateTenantFormValues = {
  ...EMPTY_SCHOOL,
  locale: 'fr',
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

export function CreateTenantForm() {
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [refusal, setRefusal] = useState<string | null>(null);
  const form = useForm<CreateTenantFormValues>({
    resolver: useSchemaResolver(createTenantSchema),
    defaultValues: EMPTY,
  });
  const creation = useMutation({
    mutationFn: (values: CreateTenantFormValues) => createTenant(requireToken(accessToken), values),
    onMutate: () => setRefusal(null),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] }),
    onError: (error) => {
      const message = errorMessage(error);
      if (isAboutTheCode(error)) form.setError('slug', { message }, { shouldFocus: true });
      else setRefusal(message);
    },
  });

  if (creation.isSuccess) {
    const { tenant, invite } = creation.data;
    return (
      <SchoolCreated
        school={tenant}
        invite={invite}
        news={newsOf(creation.data, creation.variables)}
        next={{ label: "Voir la fiche de l'école", href: `/admin/tenants/${tenant.id}` }}
        onCreateAnother={() => {
          form.reset(EMPTY);
          creation.reset();
        }}
      />
    );
  }

  const { errors } = form.formState;
  return (
    <FormProvider {...form}>
      <FormPage
        title="Nouvelle école"
        description="Son directeur recevra une invitation pour choisir son mot de passe et l'ouvrir."
        onSubmit={form.handleSubmit((values) => creation.mutate(values))}
        submitting={creation.isPending}
        error={refusal}
        submitLabel="Créer l'école"
        cancelHref="/admin/tenants"
      >
        <NewSchoolFields />
        <FormSection legend="Réglages de départ">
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
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register('sendInviteEmail')} />
            Envoyer l&apos;invitation par e-mail dès la création
          </label>
        </FormSection>
      </FormPage>
    </FormProvider>
  );
}

function newsOf(
  { tenant, invite, inviteEmailSent }: CreateTenantResponse,
  { adminEmail, sendInviteEmail }: CreateTenantFormValues,
): ReactNode {
  if (!invite) {
    return `L'adresse ${tenant.customDomain} est en cours de création. L'invitation partira à ${adminEmail} dès qu'elle fonctionnera.`;
  }
  if (!sendInviteEmail) {
    return `Transmettez ce lien à ${adminEmail} : aucun e-mail n'a été envoyé.`;
  }
  return <InvitationNews email={adminEmail} emailSent={inviteEmailSent} />;
}
