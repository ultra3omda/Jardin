'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { ApiError, verifyEmail } from '@/lib/api/client';
import { apiFailure } from '@/lib/api/error-message';
import { useErrorMessage } from '@/lib/api/use-error-message';

import { AuthCard } from '../_components/auth-card';
import { NewPasswordHint } from '../_components/new-password-hint';
import { Refusal } from '../_components/refusal';
import { useAuthPath } from '../_components/school-of-address';
import { WaitingCard } from '../_components/waiting-card';

/** Shorter than that, the link was cut by the mail program. */
const TOKEN_MIN_LENGTH = 20;

function useAddressCheck(token: string) {
  const [status, setStatus] = useState<'checking' | 'done' | 'failed'>('checking');
  const [error, setError] = useState<unknown>(null);
  const hasAttempted = useRef(false);

  const check = useCallback(async () => {
    setStatus('checking');
    try {
      if (token.length < TOKEN_MIN_LENGTH) {
        throw apiFailure(400, 'EMAIL_VERIFICATION_TOKEN_UNKNOWN');
      }
      await verifyEmail(token);
      setStatus('done');
    } catch (err) {
      setError(err);
      setStatus('failed');
    }
  }, [token]);

  // Once only: the link serves a single time, and a second try would say that it is used.
  useEffect(() => {
    if (hasAttempted.current) return;
    hasAttempted.current = true;
    void check();
  }, [check]);

  return { status, error, check };
}

function Confirmed() {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <AuthCard
      title={t('verify.done')}
      illustration="adresse-verifiee"
      isResult
      description={t('verify.doneText')}
    >
      <Button asChild className="w-full">
        <Link href={authPath('login')}>{t('signIn')}</Link>
      </Button>
    </AuthCard>
  );
}

function NotConfirmed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');
  const authPath = useAuthPath();
  const errorMessage = useErrorMessage();
  // Without a refusal of the link itself, the same link may work in a moment.
  const isLinkRefused =
    error instanceof ApiError && error.code?.startsWith('EMAIL_VERIFICATION_TOKEN_');

  return (
    <AuthCard
      title={t('verify.failed')}
      illustration={isLinkRefused ? 'lien-expire' : undefined}
      isResult
    >
      <Refusal>{errorMessage(error)}</Refusal>
      {isLinkRefused ? (
        <div className="text-sm text-muted-foreground">
          <NewPasswordHint />
        </div>
      ) : (
        <Button className="w-full" onClick={onRetry}>
          {tCommon('retry')}
        </Button>
      )}
      <Button asChild variant="outline" className="w-full">
        <Link href={authPath('login')}>{t('signIn')}</Link>
      </Button>
    </AuthCard>
  );
}

function AddressCheck() {
  const t = useTranslations('auth');
  const token = useSearchParams().get('token') ?? '';
  const { status, error, check } = useAddressCheck(token);

  if (status === 'checking') return <WaitingCard>{t('verify.checking')}</WaitingCard>;
  if (status === 'done') return <Confirmed />;
  return <NotConfirmed error={error} onRetry={() => void check()} />;
}

export default function VerifyEmailPage() {
  const t = useTranslations('auth');

  return (
    <Suspense fallback={<WaitingCard>{t('verify.checking')}</WaitingCard>}>
      <AddressCheck />
    </Suspense>
  );
}
