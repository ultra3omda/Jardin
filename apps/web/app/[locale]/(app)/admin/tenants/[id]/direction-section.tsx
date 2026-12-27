'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InviteDirectorDialog } from '@/components/admin/invite-director-dialog';
import { ltr } from '@/components/admin/left-to-right';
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

/** The invitation that makes sense next. */
const INVITATIONS: Record<DirectionState, 'first' | 'again' | 'another'> = {
  active: 'another',
  invited: 'again',
  expired: 'again',
  missing: 'first',
};

/** Who directs the school, and how to bring that person in. */
export function DirectionSection({ school }: { school: TenantSummary }) {
  const t = useTranslations('platform.direction');
  const tSchools = useTranslations('schools');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [isInviting, setIsInviting] = useState(false);

  const state = directionState(school.adminOnboarded, school.inviteStatus);
  const invitation = INVITATIONS[state];
  const { action, description } = {
    first: { action: t('invite'), description: t('inviteText') },
    again: { action: tSchools('invitation.sendAgain'), description: t('checkAddress') },
    another: { action: t('nameAnother'), description: t('nameAnotherText') },
  }[invitation];
  const send = invitation === 'another' ? inviteDirector : resendInvite;
  return (
    <SchoolSection title={tSchools('direction.title')}>
      <DirectionBadge state={state} />
      <p className="text-sm text-muted-foreground">
        {t.rich(situationOf(school, state), { email: school.invitedEmail ?? '', ltr })}
      </p>
      <Button
        type="button"
        variant={state === 'active' ? 'outline' : 'default'}
        className="w-fit"
        onClick={() => setIsInviting(true)}
      >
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

/** Where the school stands, as a text of `platform.direction`. */
function situationOf({ inviteStatus }: TenantSummary, state: DirectionState) {
  if (state === 'missing') return 'nobody';
  if (state === 'invited') return 'waiting';
  if (state === 'expired') return 'lapsed';
  if (inviteStatus === 'pending') return 'otherWaiting';
  if (inviteStatus === 'expired') return 'otherLapsed';
  return 'inUse';
}
