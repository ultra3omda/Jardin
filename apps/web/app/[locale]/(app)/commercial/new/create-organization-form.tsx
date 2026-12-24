'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { EMPTY_SCHOOL, NewSchoolFields } from '@/components/admin/new-school-fields';
import { invitationNews, SchoolCreated } from '@/components/admin/school-created';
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

const MISSING_FILE =
  'Choisissez le fichier du contrat, ou videz cette partie : vous pourrez ajouter le contrat plus tard.';

export function CreateOrganizationForm() {
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [contract, setContract] = useState<ContractDraft>(NO_CONTRACT);
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<NewSchoolValues>({
    resolver: zodResolver(newSchoolSchema),
    defaultValues: EMPTY_SCHOOL,
  });

  const creation = useMutation({
    mutationFn: async (school: NewSchoolValues) => {
      const token = requireToken(accessToken);
      const sent = contract.file && (await sendContract(token, contract.file, contract));
      return createOrganization(token, { ...school, ...(sent && { contract: sent }) });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['commercial'] }),
    onError: (error) => setProblem(errorMessage(error)),
  });
  useUnsavedChanges(!creation.isSuccess && (form.formState.isDirty || !isBlank(contract)));

  function submit(school: NewSchoolValues) {
    const isLeftOut = isBlank(contract);
    const found = isLeftOut ? null : contract.file ? contractProblem(contract) : MISSING_FILE;
    setProblem(found);
    if (!found) creation.mutate(school);
  }

  if (creation.isSuccess) {
    const { organization, invite, inviteEmailSent } = creation.data;
    return (
      <SchoolCreated
        school={organization}
        invite={invite}
        news={invitationNews(creation.variables.adminEmail, inviteEmailSent)}
        next={{ label: 'Voir mes organisations', href: '/commercial' }}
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
        title="Nouvelle organisation"
        description="Inscrivez l'école et invitez son directeur : il choisira son mot de passe et l'ouvrira."
        onSubmit={form.handleSubmit(submit)}
        submitting={creation.isPending}
        error={problem}
        submitLabel="Créer l'organisation"
        cancelHref="/commercial"
      >
        <NewSchoolFields />
        <FormSection legend="Contrat signé" optional>
          <p className="text-sm text-muted-foreground">
            Pas encore signé ? Laissez cette partie vide : vous l&apos;ajouterez depuis la liste de
            vos organisations.
          </p>
          <ContractFields draft={contract} onChange={setContract} />
        </FormSection>
      </FormPage>
    </FormProvider>
  );
}
