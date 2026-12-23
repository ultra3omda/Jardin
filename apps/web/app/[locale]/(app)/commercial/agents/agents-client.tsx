'use client';

import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useId, useState } from 'react';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { listAgents, setAgentActive, type CommercialAgent } from '@/lib/api/commercial';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { NewAgentForm } from './new-agent-form';

const REFRESH = ['commercial'];

const nameOf = ({ firstName, lastName }: CommercialAgent) => `${firstName} ${lastName}`;

export function AgentsClient() {
  const titleId = useId();
  return (
    <div className="space-y-8">
      <NewAgentForm />
      <section aria-labelledby={titleId} className="space-y-2">
        <h2 id={titleId} className="text-lg font-semibold text-navy-900">
          Comptes existants
        </h2>
        <AgentsList />
      </section>
    </div>
  );
}

function AgentsList() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [leaving, setLeaving] = useState<CommercialAgent | null>(null);
  const { data, isError, refetch } = useQuery({
    queryKey: ['commercial', 'agents'],
    queryFn: () => listAgents(requireToken(accessToken)),
    enabled: !!accessToken,
  });

  if (isError) {
    return (
      <ErrorRetry message="Impossible de charger les commerciaux." onRetry={() => void refetch()} />
    );
  }
  if (!data) return <Skeleton className="h-32 w-full rounded-lg" />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title="Aucun commercial"
        description="Créez le premier compte avec le formulaire ci-dessus."
      />
    );
  }

  const agents = [...data.filter((a) => a.isActive), ...data.filter((a) => !a.isActive)];
  return (
    <>
      <ul className="divide-y divide-border rounded-lg border bg-card">
        {agents.map((agent) => (
          <li key={agent.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {nameOf(agent)}
                {!agent.isActive && <ClosedAccountBadge />}
              </p>
              <p className="break-all text-muted-foreground">{agent.email}</p>
            </div>
            {agent.isActive ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Désactiver ${nameOf(agent)}`}
                onClick={() => setLeaving(agent)}
              >
                Désactiver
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
        <ConfirmAction
          title={`Désactiver le compte de ${nameOf(leaving)} ?`}
          description="Cette personne sera déconnectée et ne pourra plus se connecter. Les écoles qu'elle a inscrites et leurs contrats sont conservés."
          confirmLabel="Désactiver"
          destructive
          action={(token) => setAgentActive(token, leaving.id, false)}
          refresh={REFRESH}
          done={`${nameOf(leaving)} ne peut plus se connecter.`}
          onClose={() => setLeaving(null)}
        />
      )}
    </>
  );
}
