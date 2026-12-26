'use client';

import { whose } from '@ecole-saas/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InviteDirectorDialog } from '@/components/admin/invite-director-dialog';
import { ltr } from '@/components/admin/left-to-right';
import { DirectionBadge, directionState } from '@/components/admin/school-direction';
import { ContractDialog } from '@/components/commercial/contract-dialog';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { Link } from '@/i18n/routing';
import {
  listOrganizations,
  resendOrganizationInvite,
  type OrganizationSummary,
} from '@/lib/api/commercial';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

const NEW_SCHOOL = '/commercial/new';

/** What is being done for a school of the list. */
interface Task {
  kind: 'invitation' | 'contract';
  organization: OrganizationSummary;
}

export function CommercialOrgsList() {
  const t = useTranslations('sales');
  const accessToken = useAuthStore((s) => s.accessToken);
  const [task, setTask] = useState<Task | null>(null);
  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['commercial', 'organizations'],
    queryFn: () => listOrganizations(requireToken(accessToken)),
    enabled: !!accessToken,
  });
  const rows = data ?? [];
  // One filled button on the screen: with no school yet, it stands in the empty page.
  const isKnownEmpty = data?.length === 0;

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('intro')}
        action={
          isKnownEmpty ? undefined : (
            <Button asChild>
              <Link href={NEW_SCHOOL}>{t('new')}</Link>
            </Button>
          )
        }
        isLoading={isLoading}
        isError={isLoadingError}
        isEmpty={rows.length === 0}
        onRetry={() => void refetch()}
        errorMessage={t('notLoaded')}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        emptyAction={{ label: t('new'), href: NEW_SCHOOL }}
        emptyIllustration="premiere-ecole"
        skeletonCols={5}
      >
        <OrganizationsTable organizations={rows} onTask={setTask} />
      </ResourceListPage>
      {task && <TaskDialog task={task} onClose={() => setTask(null)} />}
    </>
  );
}

/** The window of what is being done: the contract of a school, or the invitation to send again. */
function TaskDialog({
  task: { kind, organization },
  onClose,
}: {
  task: Task;
  onClose: () => void;
}) {
  const t = useTranslations('sales');
  const tSchools = useTranslations('schools');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  if (kind === 'contract') return <ContractDialog organization={organization} onClose={onClose} />;
  return (
    <InviteDirectorDialog
      title={tSchools('invitation.sendAgain')}
      description={t('checkAddress', whose(organization.name))}
      email={organization.invitedEmail}
      send={(email) => resendOrganizationInvite(requireToken(accessToken), organization.id, email)}
      onSent={() => void queryClient.invalidateQueries({ queryKey: ['commercial'] })}
      onClose={onClose}
    />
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
    <Table label={t('title')}>
      <TableHead>
        <Th>{tSchools('school')}</Th>
        <Th>{t('state')}</Th>
        <Th>{tSchools('direction.title')}</Th>
        <Th isNumber>{t('contracts')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {organizations.map((organization) => (
          <OrganizationRow key={organization.id} organization={organization} onTask={onTask} />
        ))}
      </TableBody>
    </Table>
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
  const { number } = useFormats();
  const { name, slug, status, inviteStatus, onboardingCompleted, contractsCount } = organization;
  // Set up by other means than an invitation, a school has a director as well.
  const isDirected = inviteStatus === 'consumed' || onboardingCompleted;
  return (
    <Tr>
      <Td className="min-w-48 py-2">
        <span className="block font-semibold text-foreground">{name}</span>
        <span className="block text-muted-foreground">
          {tSchools.rich('codeIs', { code: slug, ltr })}
        </span>
      </Td>
      <Td>
        <StatusChip domain="tenant" value={status}>
          {t(`states.${status}`)}
        </StatusChip>
      </Td>
      <Td>
        <DirectionBadge state={directionState(isDirected, inviteStatus)} />
      </Td>
      <Td isNumber className="text-foreground">
        {number(contractsCount)}
      </Td>
      <Td className="py-1">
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
      </Td>
    </Tr>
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
