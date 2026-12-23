'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';

import { EMPTY_SCHOOL, NewSchoolFields, SELECT_CLASS } from '@/components/admin/new-school-fields';
import { invitationNews, SchoolCreated } from '@/components/admin/school-created';
import { FormField, FormPage, FormSection } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import { createTenant, type CreateTenantResponse } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { createTenantSchema, type CreateTenantFormValues } from '@/lib/validation/tenant.schemas';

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
  const form = useForm<CreateTenantFormValues>({
    resolver: zodResolver(createTenantSchema),
    defaultValues: EMPTY,
  });
  const creation = useMutation({
    mutationFn: (values: CreateTenantFormValues) => createTenant(requireToken(accessToken), values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] }),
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
        error={creation.error && errorMessage(creation.error)}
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
): string {
  if (!invite) {
    return `L'adresse ${tenant.customDomain} est en cours de création. L'invitation partira à ${adminEmail} dès qu'elle fonctionnera.`;
  }
  if (!sendInviteEmail) {
    return `Transmettez ce lien à ${adminEmail} : aucun e-mail n'a été envoyé.`;
  }
  return invitationNews(adminEmail, inviteEmailSent);
}
