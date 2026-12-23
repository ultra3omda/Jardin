'use client';

import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useState } from 'react';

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
import { formatEventDay } from '@/lib/ui/format-day';

import { CreateInviteModal } from './_components/create-invite-modal';

const STATUS_BADGE: Record<InviteTokenStatus, { label: string; tone: string }> = {
  pending: { label: 'En attente', tone: 'bg-amber-100 text-amber-800' },
  consumed: { label: 'Utilisée', tone: 'bg-emerald-100 text-emerald-800' },
  expired: { label: 'Expirée', tone: 'bg-muted text-muted-foreground' },
};

const addressOf = (invite: InviteToken) => invite.invitedEmail ?? 'Toute adresse';

/** Every link that lets somebody direct a school, those sent from the page of a school too. */
export function InviteTokensList() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isCreating, setIsCreating] = useState(false);
  const [toRevoke, setToRevoke] = useState<InviteToken | null>(null);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'invite-tokens'],
    queryFn: () => listInviteTokens(requireToken(accessToken)),
    enabled: !!accessToken,
  });
  const invites = data ?? [];

  return (
    <ResourceListPage
      title="Invitations"
      description="Les liens envoyés pour diriger une école, ou pour en créer une."
      action={
        <Button type="button" variant="accent" onClick={() => setIsCreating(true)}>
          Inviter à créer une école
        </Button>
      }
      isLoading={isLoading}
      isError={isError}
      isEmpty={invites.length === 0}
      onRetry={() => void refetch()}
      errorMessage="Impossible de charger les invitations."
      emptyTitle="Aucune invitation"
      emptyDescription="Les invitations envoyées aux directeurs apparaîtront ici."
      emptyIcon={<Mail className="h-8 w-8" aria-hidden="true" />}
      skeletonCols={6}
    >
      <InvitesTable invites={invites} onRevoke={setToRevoke} />
      {isCreating && <CreateInviteModal onClose={() => setIsCreating(false)} />}
      {toRevoke && (
        <ConfirmAction
          title="Révoquer cette invitation ?"
          description={`Le lien envoyé à ${addressOf(toRevoke)} ne fonctionnera plus.`}
          confirmLabel="Révoquer"
          destructive
          action={(token) => revokeInviteToken(token, toRevoke.id)}
          refresh={['admin']}
          done="Invitation révoquée."
          onClose={() => setToRevoke(null)}
        />
      )}
    </ResourceListPage>
  );
}

interface InvitesTableProps {
  invites: InviteToken[];
  onRevoke: (invite: InviteToken) => void;
}

function InvitesTable({ invites, onRevoke }: InvitesTableProps) {
  return (
    <div className="relative overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-muted/50">
          <tr>
            <Th>Adresse</Th>
            <Th>École</Th>
            <Th>Créée le</Th>
            <Th>Expire le</Th>
            <Th>État</Th>
            <Th>
              <span className="sr-only">Actions</span>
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
  const { label, tone } = STATUS_BADGE[invite.status];
  return (
    <tr className="hover:bg-muted/30">
      <td className="px-4 py-3">{addressOf(invite)}</td>
      <td className="px-4 py-3">
        {invite.tenantId ? (
          <Link
            href={`/admin/tenants/${invite.tenantId}`}
            className="font-medium text-primary hover:underline"
          >
            {invite.organizationName}
          </Link>
        ) : (
          <span className="text-muted-foreground">École à créer</span>
        )}
      </td>
      <td className="px-4 py-3 text-muted-foreground">{formatEventDay(invite.createdAt)}</td>
      <td className="px-4 py-3 text-muted-foreground">{formatEventDay(invite.expiresAt)}</td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}
        >
          {label}
        </span>
      </td>
      <td className="px-4 py-3 text-end">
        {invite.status === 'pending' && (
          <Button type="button" variant="outline" size="sm" onClick={onRevoke}>
            Révoquer
            <span className="sr-only"> l&apos;invitation de {addressOf(invite)}</span>
          </Button>
        )}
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
