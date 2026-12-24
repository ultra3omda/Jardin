'use client';

import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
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

const STATUS_TONE: Record<InviteTokenStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  consumed: 'bg-emerald-100 text-emerald-800',
  expired: 'bg-muted text-muted-foreground',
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

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('intro')}
        action={
          <Button type="button" variant="accent" onClick={() => setIsCreating(true)}>
            {t('new')}
          </Button>
        }
        isLoading={isLoading}
        isError={isLoadingError}
        isEmpty={invites.length === 0}
        onRetry={() => void refetch()}
        errorMessage={t('notLoaded')}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        emptyIcon={<Mail className="h-8 w-8" aria-hidden="true" />}
        skeletonCols={6}
      >
        <InvitesTable invites={invites} onRevoke={setToRevoke} />
      </ResourceListPage>
      {isCreating && <CreateInviteModal onClose={() => setIsCreating(false)} />}
      {toRevoke && (
        <ConfirmAction
          title={t('revokeTitle')}
          description={
            toRevoke.invitedEmail
              ? t('revokeText', { email: toRevoke.invitedEmail })
              : t('revokeOpenText')
          }
          confirmLabel={t('revoke')}
          destructive
          action={(token) => revokeInviteToken(token, toRevoke.id)}
          refresh={['admin']}
          done={t('revoked')}
          onClose={() => setToRevoke(null)}
        />
      )}
    </>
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
    <div className="relative overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            <Th>{t('address')}</Th>
            <Th>{tSchools('school')}</Th>
            <Th>{t('createdOn')}</Th>
            <Th>{t('expiresOn')}</Th>
            <Th>{t('state')}</Th>
            <Th>
              <span className="sr-only">{tCommon('actions')}</span>
            </Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-sm">
          {invites.map((invite) => (
            <InviteRow key={invite.id} invite={invite} onRevoke={() => onRevoke(invite)} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InviteRow({ invite, onRevoke }: { invite: InviteToken; onRevoke: () => void }) {
  const t = useTranslations('platform.invites');
  const tCommon = useTranslations('common');
  const { dayOf } = useFormats();
  const address = invite.invitedEmail ?? t('anyAddress');
  return (
    <tr className="hover:bg-muted/30">
      <td className="px-4 py-3">
        <bdi>{address}</bdi>
      </td>
      <td className="min-w-40 px-4 py-3">
        {invite.tenantId ? (
          <Link
            href={`/admin/tenants/${invite.tenantId}`}
            className="font-medium text-primary hover:underline"
          >
            {invite.organizationName}
          </Link>
        ) : (
          <span className="text-muted-foreground">{t('toCreate')}</span>
        )}
      </td>
      <td className="px-4 py-3 text-muted-foreground">{dayOf(invite.createdAt)}</td>
      <td className="px-4 py-3 text-muted-foreground">{dayOf(invite.expiresAt)}</td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[invite.status]}`}
        >
          {t(`states.${invite.status}`)}
        </span>
      </td>
      <td className="px-4 py-3 text-end">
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
      </td>
    </tr>
  );
}

function Th({ children }: { children: ReactNode }) {
  return (
    <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-muted-foreground">
      {children}
    </th>
  );
}
