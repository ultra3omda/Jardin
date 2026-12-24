'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InviteDirectorDialog } from '@/components/admin/invite-director-dialog';
import { ltr } from '@/components/admin/left-to-right';
import { DirectionBadge, directionState } from '@/components/admin/school-direction';
import { ContractDialog } from '@/components/commercial/contract-dialog';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import {
  listOrganizations,
  resendOrganizationInvite,
  type OrganizationSummary,
} from '@/lib/api/commercial';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** What is being done for a school of the list. */
interface Task {
  kind: 'invitation' | 'contract';
  organization: OrganizationSummary;
}

export function CommercialOrgsList() {
  const t = useTranslations('sales');
  const tSchools = useTranslations('schools');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [task, setTask] = useState<Task | null>(null);
  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['commercial', 'organizations'],
    queryFn: () => listOrganizations(requireToken(accessToken)),
    enabled: !!accessToken,
  });
  const rows = data ?? [];
  const close = () => setTask(null);

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('intro')}
        action={
          <Button asChild variant="accent">
            <Link href="/commercial/new">{t('new')}</Link>
          </Button>
        }
        isLoading={isLoading}
        isError={isLoadingError}
        isEmpty={rows.length === 0}
        onRetry={() => void refetch()}
        errorMessage={t('notLoaded')}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        emptyIcon={<Building2 className="h-8 w-8" aria-hidden="true" />}
        skeletonCols={5}
      >
        <OrganizationsTable organizations={rows} onTask={setTask} />
      </ResourceListPage>
      {task?.kind === 'contract' && (
        <ContractDialog organization={task.organization} onClose={close} />
      )}
      {task?.kind === 'invitation' && (
        <InviteDirectorDialog
          title={tSchools('invitation.sendAgain')}
          description={t('checkAddress', { name: task.organization.name })}
          email={task.organization.invitedEmail}
          send={(email) =>
            resendOrganizationInvite(requireToken(accessToken), task.organization.id, email)
          }
          onSent={() => void queryClient.invalidateQueries({ queryKey: ['commercial'] })}
          onClose={close}
        />
      )}
    </>
  );
}

interface OrganizationsTableProps {
  organizations: OrganizationSummary[];
  onTask: (task: Task) => void;
}

function OrganizationsTable({ organizations, onTask }: OrganizationsTableProps) {
  const t = useTranslations('sales');
  const tSchools = useTranslations('schools');
  const tCommon = useTranslations('common');
  return (
    <div className="relative overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            <Th>{tSchools('school')}</Th>
            <Th>{t('state')}</Th>
            <Th>{tSchools('direction.title')}</Th>
            <Th>{t('contracts')}</Th>
            <Th>
              <span className="sr-only">{tCommon('actions')}</span>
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
  const t = useTranslations('sales');
  const tSchools = useTranslations('schools');
  const { name, slug, status, inviteStatus, onboardingCompleted, contractsCount } = organization;
  // Set up by other means than an invitation, a school has a director as well.
  const isDirected = inviteStatus === 'consumed' || onboardingCompleted;
  return (
    <tr className="hover:bg-muted/30">
      <td className="min-w-48 px-4 py-3 text-sm">
        <span className="block font-medium">{name}</span>
        <span className="block text-xs text-muted-foreground">
          {tSchools.rich('codeIs', { code: slug, ltr })}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm">{t(`states.${status}`)}</td>
      <td className="px-4 py-3">
        <DirectionBadge state={directionState(isDirected, inviteStatus)} />
      </td>
      <td className="px-4 py-3 text-sm">{contractsCount}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          {!isDirected && (
            <RowAction
              label={tSchools('invitation.sendAgain')}
              school={name}
              onClick={() => onTask({ kind: 'invitation', organization })}
            />
          )}
          <RowAction
            label={contractsCount === 0 ? t('contract.add') : t('contracts')}
            school={name}
            onClick={() => onTask({ kind: 'contract', organization })}
          />
        </div>
      </td>
    </tr>
  );
}

interface RowActionProps {
  label: string;
  /** Named to a screen reader only: the eye sees which row it is on. */
  school: string;
  onClick: () => void;
}

function RowAction({ label, school, onClick }: RowActionProps) {
  const t = useTranslations('common');
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={t('labelled', { label, value: school })}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-muted-foreground">
      {children}
    </th>
  );
}
