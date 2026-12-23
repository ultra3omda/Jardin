'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useState } from 'react';

import { InviteDirectorDialog } from '@/components/admin/invite-director-dialog';
import { DirectionBadge, directionState } from '@/components/admin/school-direction';
import { ContractDialog } from '@/components/commercial/contract-dialog';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import {
  listOrganizations,
  resendOrganizationInvite,
  type OrganizationSummary,
  type TenantStatus,
} from '@/lib/api/commercial';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const STATUS_LABELS: Record<TenantStatus, string> = {
  PENDING_ONBOARDING: 'Pas encore ouverte',
  ACTIVE: 'Ouverte',
  SUSPENDED: 'Suspendue',
};

/** What is being done for a school of the list. */
interface Task {
  kind: 'invitation' | 'contract';
  organization: OrganizationSummary;
}

export function CommercialOrgsList() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [task, setTask] = useState<Task | null>(null);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['commercial', 'organizations'],
    queryFn: () => listOrganizations(requireToken(accessToken)),
    enabled: !!accessToken,
  });
  const rows = data ?? [];
  const close = () => setTask(null);

  return (
    <ResourceListPage
      title="Organisations"
      description="Les écoles que vous avez inscrites, leur directeur et leurs contrats."
      action={
        <Button asChild variant="accent">
          <Link href="/commercial/new">Nouvelle organisation</Link>
        </Button>
      }
      isLoading={isLoading}
      isError={isError}
      isEmpty={rows.length === 0}
      onRetry={() => void refetch()}
      errorMessage="Impossible de charger les organisations."
      emptyTitle="Aucune organisation"
      emptyDescription="Les écoles que vous inscrivez apparaîtront ici."
      emptyIcon={<Building2 className="h-8 w-8" aria-hidden="true" />}
      skeletonCols={5}
    >
      <OrganizationsTable organizations={rows} onTask={setTask} />
      {task?.kind === 'contract' && (
        <ContractDialog organization={task.organization} onClose={close} />
      )}
      {task?.kind === 'invitation' && (
        <InviteDirectorDialog
          title="Renvoyer l'invitation"
          description={`Vérifiez l'adresse du directeur de ${task.organization.name}. Le lien envoyé précédemment ne fonctionnera plus.`}
          email={task.organization.invitedEmail}
          send={(email) =>
            resendOrganizationInvite(requireToken(accessToken), task.organization.id, email)
          }
          onSent={() => void queryClient.invalidateQueries({ queryKey: ['commercial'] })}
          onClose={close}
        />
      )}
    </ResourceListPage>
  );
}

interface OrganizationsTableProps {
  organizations: OrganizationSummary[];
  onTask: (task: Task) => void;
}

function OrganizationsTable({ organizations, onTask }: OrganizationsTableProps) {
  return (
    <div className="relative overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            <Th>École</Th>
            <Th>État</Th>
            <Th>Direction</Th>
            <Th>Contrats</Th>
            <Th>
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {organizations.map((organization) => (
            <OrganizationRow key={organization.id} organization={organization} onTask={onTask} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrganizationRow({
  organization,
  onTask,
}: {
  organization: OrganizationSummary;
  onTask: OrganizationsTableProps['onTask'];
}) {
  const { name, slug, status, inviteStatus, contractsCount } = organization;
  const isDirected = inviteStatus === 'consumed';
  return (
    <tr className="hover:bg-muted/30">
      <td className="px-4 py-3 text-sm">
        <span className="block font-medium">{name}</span>
        <span className="block text-xs text-muted-foreground">Code école : {slug}</span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm">{STATUS_LABELS[status]}</td>
      <td className="px-4 py-3">
        <DirectionBadge state={directionState(isDirected, inviteStatus)} />
      </td>
      <td className="px-4 py-3 text-sm">{contractsCount}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          {!isDirected && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onTask({ kind: 'invitation', organization })}
            >
              Renvoyer l&apos;invitation
              <span className="sr-only"> de {name}</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onTask({ kind: 'contract', organization })}
          >
            {contractsCount === 0 ? 'Ajouter un contrat' : 'Contrats'}
            <span className="sr-only"> de {name}</span>
          </Button>
        </div>
      </td>
    </tr>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-muted-foreground">
      {children}
    </th>
  );
}
