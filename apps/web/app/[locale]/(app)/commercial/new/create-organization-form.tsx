'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import {
  EMPTY_SCHOOL,
  isAboutTheCode,
  NewSchoolFields,
} from '@/components/admin/new-school-fields';
import { InvitationNews, SchoolCreated } from '@/components/admin/school-created';
import {
  contractProblem,
  isBlank,
  NO_CONTRACT,
  sendContract,
  type ContractDraft,
} from '@/components/commercial/contract-draft';
import { ContractFields } from '@/components/commercial/contract-fields';
import { FormPage, FormSection } from '@/components/crud/form-page';
import { createOrganization } from '@/lib/api/commercial';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { newSchoolSchema, type NewSchoolValues } from '@/lib/validation/tenant.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export function CreateOrganizationForm() {
  const t = useTranslations('sales');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [contract, setContract] = useState<ContractDraft>(NO_CONTRACT);
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<NewSchoolValues>({
    resolver: useSchemaResolver(newSchoolSchema),
    defaultValues: EMPTY_SCHOOL,
  });

  const creation = useMutation({
    mutationFn: async (school: NewSchoolValues) => {
      const token = requireToken(accessToken);
      const sent = contract.file && (await sendContract(token, contract.file, contract));
      return createOrganization(token, { ...school, ...(sent && { contract: sent }) });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['commercial'] }),
    onError: (error) => {
      const message = errorMessage(error);
      if (isAboutTheCode(error)) form.setError('slug', { message }, { shouldFocus: true });
      else setProblem(message);
    },
  });
  useUnsavedChanges(!creation.isSuccess && (form.formState.isDirty || !isBlank(contract)));

  function submit(school: NewSchoolValues) {
    const isLeftOut = isBlank(contract);
    const found = isLeftOut ? null : contract.file ? contractProblem(contract) : 'halfFilled';
    setProblem(found && t(`contract.problems.${found}`));
    if (!found) creation.mutate(school);
  }

  if (creation.isSuccess) {
    const { organization, invite, inviteEmailSent } = creation.data;
    return (
      <SchoolCreated
        school={organization}
        invite={invite}
        news={<InvitationNews email={creation.variables.adminEmail} emailSent={inviteEmailSent} />}
        next={{ label: t('create.seeAll'), href: '/commercial' }}
        onCreateAnother={() => {
          form.reset(EMPTY_SCHOOL);
          setContract(NO_CONTRACT);
          creation.reset();
        }}
      />
    );
  }

  return (
    <FormProvider {...form}>
      <FormPage
        title={t('new')}
        description={t('create.intro')}
        onSubmit={form.handleSubmit(submit)}
        submitting={creation.isPending}
        error={problem}
        submitLabel={t('create.submit')}
        cancelHref="/commercial"
      >
        <NewSchoolFields />
        <FormSection legend={t('contract.signed')} optional>
          <p className="text-sm text-muted-foreground">{t('contract.later')}</p>
          <ContractFields draft={contract} onChange={setContract} />
        </FormSection>
      </FormPage>
    </FormProvider>
  );
}
