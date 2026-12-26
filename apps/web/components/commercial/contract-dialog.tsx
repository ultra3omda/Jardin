'use client';

import { whose } from '@ecole-saas/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import {
  contractProblem,
  isBlank,
  NO_CONTRACT,
  sendContract,
  type ContractDraft,
} from '@/components/commercial/contract-draft';
import { ContractFields } from '@/components/commercial/contract-fields';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Notice } from '@/components/ui/notice';
import { attachContract, getContractLink, type OrganizationSummary } from '@/lib/api/commercial';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { bringIntoView } from '@/lib/ui/bring-into-view';
import { useToast } from '@/lib/ui/use-toast';

/** The link to a file works for ten minutes: a window left open asks for another one. */
const LINK_RENEWED_MS = 300_000;

interface ContractDialogProps {
  organization: OrganizationSummary;
  onClose: () => void;
}

/** Reads the last contract of a school, and receives the one that was just signed. */
export function ContractDialog({ organization, onClose }: ContractDialogProps) {
  const t = useTranslations('sales.contract');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ContractDraft>(NO_CONTRACT);
  const [problem, setProblem] = useState<string | null>(null);

  const saving = useMutation({
    mutationFn: async (file: File) => {
      const token = requireToken(accessToken);
      await attachContract(token, organization.id, await sendContract(token, file, draft));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['commercial'] });
      toast.success(t('saved', whose(organization.name)));
      onClose();
    },
    onError: (error) => setProblem(errorMessage(error)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = contractProblem(draft);
    setProblem(found && t(`problems.${found}`));
    if (!found && draft.file) saving.mutate(draft.file);
  }

  const isFirst = organization.contractsCount === 0;
  return (
    <Modal
      open
      size="lg"
      title={t(isFirst ? 'firstOf' : 'allOf', whose(organization.name))}
      onClose={onClose}
      dismissible={isBlank(draft)}
      isBusy={saving.isPending}
    >
      {!isFirst && <LastContract organizationId={organization.id} />}
      <form onSubmit={submit} className="space-y-4">
        <ContractFields draft={draft} onChange={setDraft} />
        {problem && (
          <Notice ref={bringIntoView} role="negative">
            {problem}
          </Notice>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={saving.isPending}>
            {t('save')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function LastContract({ organizationId }: { organizationId: string }) {
  const t = useTranslations('sales.contract');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data, error } = useQuery({
    queryKey: ['commercial', 'contract', organizationId],
    queryFn: () => getContractLink(requireToken(accessToken), organizationId),
    enabled: !!accessToken,
    refetchInterval: LINK_RENEWED_MS,
  });

  return (
    <div className="mb-6 rounded-md bg-sunken px-4 py-3 text-sm text-foreground">
      <p className="text-muted-foreground">{t('last')}</p>
      {data ? (
        <a
          href={data.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 break-all font-semibold text-primary hover:underline"
        >
          <bdi>{data.fileName}</bdi>
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">{tCommon('newTab')}</span>
        </a>
      ) : (
        <p>{error ? errorMessage(error) : t('searching')}</p>
      )}
    </div>
  );
}
