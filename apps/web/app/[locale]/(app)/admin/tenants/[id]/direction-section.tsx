'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { InviteDirectorDialog } from '@/components/admin/invite-director-dialog';
import {
  DirectionBadge,
  directionState,
  type DirectionState,
} from '@/components/admin/school-direction';
import { SchoolSection } from '@/components/admin/school-section';
import { Button } from '@/components/ui/button';
import { inviteDirector, resendInvite, type TenantSummary } from '@/lib/api/admin-tenants';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

interface Invitation {
  action: string;
  description: string;
  send: typeof resendInvite;
}

const RESEND: Invitation = {
  action: "Renvoyer l'invitation",
  description:
    "Vérifiez l'adresse avant l'envoi. Le lien envoyé précédemment ne fonctionnera plus.",
  send: resendInvite,
};
const FIRST: Invitation = {
  action: 'Inviter le directeur',
  description: "La personne invitée choisira son mot de passe et dirigera l'établissement.",
  send: resendInvite,
};
const ANOTHER: Invitation = {
  action: 'Nommer un autre directeur',
  description:
    'La personne invitée aura les mêmes droits que la direction actuelle, qui garde les siens.',
  send: inviteDirector,
};

const INVITATIONS: Record<DirectionState, Invitation> = {
  active: ANOTHER,
  invited: RESEND,
  expired: RESEND,
  missing: FIRST,
};

/** Who directs the school, and how to bring that person in. */
export function DirectionSection({ school }: { school: TenantSummary }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [isInviting, setIsInviting] = useState(false);

  const state = directionState(school.adminOnboarded, school.inviteStatus);
  const { action, description, send } = INVITATIONS[state];
  return (
    <SchoolSection title="Direction">
      <DirectionBadge state={state} />
      <p className="text-sm text-muted-foreground">{situationOf(school, state)}</p>
      <Button type="button" variant="outline" onClick={() => setIsInviting(true)}>
        {action}
      </Button>
      {isInviting && (
        <InviteDirectorDialog
          title={action}
          description={description}
          email={state === 'active' ? null : school.invitedEmail}
          send={(email) => send(requireToken(accessToken), school.id, email)}
          onSent={() => void queryClient.invalidateQueries({ queryKey: ['admin'] })}
          onClose={() => setIsInviting(false)}
        />
      )}
    </SchoolSection>
  );
}

function situationOf({ inviteStatus, invitedEmail }: TenantSummary, state: DirectionState): string {
  if (state === 'missing') return 'Personne ne dirige cet établissement pour le moment.';
  if (state === 'invited') return `${invitedEmail} n'a pas encore répondu à son invitation.`;
  if (state === 'expired') return `L'invitation envoyée à ${invitedEmail} n'est plus valable.`;
  if (inviteStatus === 'pending') {
    return `Une autre personne est invitée : ${invitedEmail} n'a pas encore répondu.`;
  }
  if (inviteStatus === 'expired') {
    return `Une autre personne a été invitée : le lien envoyé à ${invitedEmail} n'est plus valable.`;
  }
  return "La direction de l'établissement utilise Klasso.";
}
