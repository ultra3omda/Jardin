'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';

import { ApiError } from '@/lib/api/client';
import { apiFailure } from '@/lib/api/error-message';
import { lookupInvite, type InviteLookup } from '@/lib/api/invites';
import { useErrorMessage } from '@/lib/api/use-error-message';

import { WaitingCard } from '../_components/waiting-card';
import {
  NoInviteCard,
  UncheckedInviteCard,
  UnusableInviteCard,
} from './_components/invitation-cards';
import { RegisterForm } from './_components/register-form';

/** Lengths the API accepts. Outside them, the link was cut or is not one of ours. */
const TOKEN_LENGTH = { min: 20, max: 256 };

const WRONG_ROLE = 'INVITE_ROLE_NOT_SUPPORTED_FOR_REGISTER';

/** Refusals of the link itself: checking it again would change nothing. */
const UNUSABLE = new Set(['INVITE_NOT_USABLE', WRONG_ROLE]);

function InvitedRegistration({ inviteToken }: { inviteToken: string }) {
  const errorMessage = useErrorMessage();
  const [invitation, setInvitation] = useState<InviteLookup | null>(null);
  const [error, setError] = useState<unknown>(null);

  const lookUp = useCallback(async () => {
    setError(null);
    try {
      const found = await lookupInvite(inviteToken);
      // The other roles receive a link to choose a password: they never register.
      if (found.intendedRole !== 'SCHOOL_ADMIN') throw apiFailure(400, WRONG_ROLE);
      setInvitation(found);
    } catch (err) {
      setError(err);
    }
  }, [inviteToken]);

  useEffect(() => void lookUp(), [lookUp]);

  if (error instanceof ApiError && UNUSABLE.has(error.code ?? '')) {
    return <UnusableInviteCard reason={errorMessage(error)} />;
  }
  if (error) {
    return <UncheckedInviteCard reason={errorMessage(error)} onRetry={() => void lookUp()} />;
  }
  if (!invitation) return <CheckingInvite />;
  return <RegisterForm inviteToken={inviteToken} invitation={invitation} />;
}

function Registration() {
  const inviteToken = useSearchParams().get('token') ?? '';
  if (inviteToken.length < TOKEN_LENGTH.min || inviteToken.length > TOKEN_LENGTH.max) {
    return <NoInviteCard />;
  }
  return <InvitedRegistration inviteToken={inviteToken} />;
}

function CheckingInvite() {
  const t = useTranslations('auth');
  return <WaitingCard>{t('invited.checking')}</WaitingCard>;
}

export default function RegisterPage() {
  const t = useTranslations('common');

  return (
    <Suspense fallback={<WaitingCard>{t('loading')}</WaitingCard>}>
      <Registration />
    </Suspense>
  );
}
