'use client';

import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { CloseAccountDialog } from '@/components/accounts/close-account-dialog';
import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { listAgents, setAgentActive, type CommercialAgent } from '@/lib/api/commercial';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { NewAgentForm } from './new-agent-form';

const REFRESH = ['commercial'];

const nameOf = ({ firstName, lastName }: CommercialAgent) => `${firstName} ${lastName}`;

export function AgentsClient() {
  const t = useTranslations('sales.agents');
  const titleId = useId();
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      <div className="space-y-8">
        <NewAgentForm />
        <section aria-labelledby={titleId} className="space-y-2">
          <h2 id={titleId} className="text-lg font-semibold leading-[1.625rem] text-foreground">
            {t('accounts')}
          </h2>
          <AgentsList />
        </section>
      </div>
    </div>
  );
}

function AgentsList() {
  const t = useTranslations('sales.agents');
  const tAccounts = useTranslations('accounts');
  const accessToken = useAuthStore((s) => s.accessToken);
  const [leaving, setLeaving] = useState<CommercialAgent | null>(null);
  const { data, isLoadingError, refetch } = useQuery({
    queryKey: ['commercial', 'agents'],
    queryFn: () => listAgents(requireToken(accessToken)),
    enabled: !!accessToken,
  });

  if (isLoadingError) {
    return <ErrorRetry message={t('notLoaded')} onRetry={() => void refetch()} />;
  }
  if (!data) return <Skeleton className="h-32 w-full rounded-lg" />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title={t('none')}
        description={t('noneText')}
      />
    );
  }

  const agents = [...data.filter((a) => a.isActive), ...data.filter((a) => !a.isActive)];
  return (
    <>
      <ul className="divide-y divide-hairline rounded-lg border border-hairline bg-card">
        {agents.map((agent) => (
          <li
            key={agent.id}
            className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2 text-sm"
          >
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                {nameOf(agent)}
                {!agent.isActive && <ClosedAccountBadge />}
              </p>
              <p className="break-all text-muted-foreground">
                <bdi>{agent.email}</bdi>
              </p>
            </div>
            {agent.isActive ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t('closeNamed', { name: nameOf(agent) })}
                onClick={() => setLeaving(agent)}
              >
                {tAccounts('close')}
              </Button>
            ) : (
              <ReopenButton
                name={nameOf(agent)}
                reopen={(token) => setAgentActive(token, agent.id, true)}
                refresh={REFRESH}
              />
            )}
          </li>
        ))}
      </ul>
      {leaving && (
        <CloseAccountDialog
          name={nameOf(leaving)}
          consequence={t('closeText')}
          close={(token) => setAgentActive(token, leaving.id, false)}
          refresh={REFRESH}
          onClose={() => setLeaving(null)}
        />
      )}
    </>
  );
}
