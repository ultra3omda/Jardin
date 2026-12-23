'use client';

import { Loader2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiError } from '@/lib/api/client';
import { apiFailure } from '@/lib/api/error-message';
import { lookupInvite, type InviteLookup } from '@/lib/api/invites';
import { useErrorMessage } from '@/lib/api/use-error-message';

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
  if (!invitation) return <CheckingInviteCard />;
  return <RegisterForm inviteToken={inviteToken} invitation={invitation} />;
}

function RegisterPageContent() {
  const inviteToken = useSearchParams().get('token') ?? '';
  if (inviteToken.length < TOKEN_LENGTH.min || inviteToken.length > TOKEN_LENGTH.max) {
    return <NoInviteCard />;
  }
  return <InvitedRegistration inviteToken={inviteToken} />;
}

function CheckingInviteCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">Chargement…</CardTitle>
        <CardDescription>Vérification de votre invitation.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Patientez un instant…
        </div>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  // useSearchParams requires a Suspense boundary in Next.js 14 App Router
  // so the page can render statically at build time.
  return (
    <Suspense fallback={<CheckingInviteCard />}>
      <RegisterPageContent />
    </Suspense>
  );
}
