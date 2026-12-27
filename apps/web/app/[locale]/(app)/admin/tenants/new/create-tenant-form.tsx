'use client';

import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormProvider, useForm, useFormContext } from 'react-hook-form';

import { languageTitle } from '@/components/admin/language-title';
import { ltr } from '@/components/admin/left-to-right';
import {
  EMPTY_SCHOOL,
  isAboutTheCode,
  NewSchoolFields,
} from '@/components/admin/new-school-fields';
import { InvitationNews, SchoolCreated } from '@/components/admin/school-created';
import { FormField, FormPage, FormSection } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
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

const LANGUAGES: CreateTenantFormValues['locale'][] = ['fr', 'ar', 'en', 'es'];

export function CreateTenantForm() {
  const t = useTranslations('platform.newSchool');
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
        news={<CreationNews created={creation.data} typed={creation.variables} />}
        next={{ label: t('see'), href: `/admin/tenants/${tenant.id}` }}
        onCreateAnother={() => {
          form.reset(EMPTY);
          creation.reset();
        }}
      />
    );
  }

  return (
    <FormProvider {...form}>
      <FormPage
        title={t('title')}
        description={t('intro')}
        onSubmit={form.handleSubmit((values) => creation.mutate(values))}
        submitting={creation.isPending}
        error={refusal}
        submitLabel={t('submit')}
        cancelHref="/admin/tenants"
      >
        <NewSchoolFields />
        <StartingSettings />
      </FormPage>
    </FormProvider>
  );
}

/** What only the platform chooses: a sales agent fills in the rest of this form too. */
function StartingSettings() {
  const t = useTranslations('platform.newSchool');
  const { register, formState } = useFormContext<CreateTenantFormValues>();
  const { errors } = formState;
  return (
    <FormSection legend={t('settings')}>
      <FormField label={t('language')} error={errors.locale?.message}>
        <Select {...register('locale')}>
          {LANGUAGES.map((code) => (
            // Each under its own name, for the person who looks for theirs.
            <option key={code} value={code} lang={code}>
              {languageTitle(code, code)}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField
        label={t('colour')}
        hint={t('colourHint')}
        error={errors.primaryColor && t('colourInvalid')}
      >
        {/* The example is the colour a school has when it chooses none. */}
        <Input {...register('primaryColor')} placeholder={DEFAULT_BRAND.primaryColor} dir="ltr" />
      </FormField>
      <label className="flex min-h-11 w-fit items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          className="h-5 w-5 rounded-sm accent-primary"
          {...register('sendInviteEmail')}
        />
        {t('sendNow')}
      </label>
    </FormSection>
  );
}

interface CreationNewsProps {
  created: CreateTenantResponse;
  typed: CreateTenantFormValues;
}

/** What became of the invitation. It waits when the school is to have an address of its own. */
function CreationNews({ created, typed }: CreationNewsProps) {
  const t = useTranslations('platform.newSchool');
  const { tenant, invite, inviteEmailSent } = created;
  const { adminEmail: email, sendInviteEmail } = typed;
  if (!invite) {
    return <>{t.rich('sentLater', { address: tenant.customDomain ?? '', email, ltr })}</>;
  }
  if (!sendInviteEmail) return <>{t.rich('passOn', { email, ltr })}</>;
  return <InvitationNews email={email} emailSent={inviteEmailSent} />;
}
