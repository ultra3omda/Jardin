'use client';

import type { StatusRole } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { Link } from '@/i18n/routing';
import {
  listInviteTokens,
  revokeInviteToken,
  type InviteToken,
  type InviteTokenStatus,
} from '@/lib/api/admin-invite-tokens';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

import { CreateInviteModal } from './_components/create-invite-modal';

/** What each state means (design-system/klasso/pages/console-klasso.md). */
const MEANING: Record<InviteTokenStatus, StatusRole> = {
  pending: 'info',
  consumed: 'positive',
  expired: 'neutral',
};

/** Every link that lets somebody direct a school, those sent from the page of a school too. */
export function InviteTokensList() {
  const t = useTranslations('platform.invites');
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isCreating, setIsCreating] = useState(false);
  const [toRevoke, setToRevoke] = useState<InviteToken | null>(null);
  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['admin', 'invite-tokens'],
    queryFn: () => listInviteTokens(requireToken(accessToken)),
    enabled: !!accessToken,
  });
  const invites = data ?? [];
  const create = () => setIsCreating(true);
  // One filled button on the screen: with nothing listed yet, it stands in the empty page.
  const isKnownEmpty = data?.length === 0;

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('intro')}
        action={
          isKnownEmpty ? undefined : (
            <Button type="button" onClick={create}>
              {t('new')}
            </Button>
          )
        }
        isLoading={isLoading}
        isError={isLoadingError}
        isEmpty={invites.length === 0}
        onRetry={() => void refetch()}
        errorMessage={t('notLoaded')}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        emptyAction={{ label: t('new'), onClick: create }}
        emptyIcon={<Mail className="h-8 w-8" aria-hidden="true" />}
        skeletonCols={6}
      >
        <InvitesTable invites={invites} onRevoke={setToRevoke} />
      </ResourceListPage>
      {isCreating && <CreateInviteModal onClose={() => setIsCreating(false)} />}
      {toRevoke && <RevokeQuestion invite={toRevoke} onClose={() => setToRevoke(null)} />}
    </>
  );
}

/** Asked before a link stops working: it cannot be given back. */
function RevokeQuestion({ invite, onClose }: { invite: InviteToken; onClose: () => void }) {
  const t = useTranslations('platform.invites');
  return (
    <ConfirmAction
      title={t('revokeTitle')}
      description={
        invite.invitedEmail ? t('revokeText', { email: invite.invitedEmail }) : t('revokeOpenText')
      }
      confirmLabel={t('revoke')}
      destructive
      action={(token) => revokeInviteToken(token, invite.id)}
      refresh={['admin']}
      done={t('revoked')}
      onClose={onClose}
    />
  );
}

interface InvitesTableProps {
  invites: InviteToken[];
  onRevoke: (invite: InviteToken) => void;
}

function InvitesTable({ invites, onRevoke }: InvitesTableProps) {
  const t = useTranslations('platform.invites');
  const tSchools = useTranslations('schools');
  const tCommon = useTranslations('common');
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{t('address')}</Th>
        <Th>{tSchools('school')}</Th>
        <Th>{t('createdOn')}</Th>
        <Th>{t('expiresOn')}</Th>
        <Th>{t('state')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} onRevoke={() => onRevoke(invite)} />
        ))}
      </TableBody>
    </Table>
  );
}

function InviteRow({ invite, onRevoke }: { invite: InviteToken; onRevoke: () => void }) {
  const t = useTranslations('platform.invites');
  const tCommon = useTranslations('common');
  const { dayOf } = useFormats();
  const address = invite.invitedEmail ?? t('anyAddress');
  return (
    <Tr>
      <Td className="text-foreground">
        <bdi>{address}</bdi>
      </Td>
      <Td className="min-w-40">
        {invite.tenantId ? (
          <Link
            href={`/admin/tenants/${invite.tenantId}`}
            className="font-semibold text-primary hover:underline"
          >
            {invite.organizationName}
          </Link>
        ) : (
          <span className="text-muted-foreground">{t('toCreate')}</span>
        )}
      </Td>
      <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
        {dayOf(invite.createdAt)}
      </Td>
      <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
        {dayOf(invite.expiresAt)}
      </Td>
      <Td>
        <StatusChip role={MEANING[invite.status]}>{t(`states.${invite.status}`)}</StatusChip>
      </Td>
      <Td className="text-end">
        {invite.status === 'pending' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={tCommon('labelled', { label: t('revoke'), value: address })}
            onClick={onRevoke}
          >
            {t('revoke')}
          </Button>
        )}
      </Td>
    </Tr>
  );
}
