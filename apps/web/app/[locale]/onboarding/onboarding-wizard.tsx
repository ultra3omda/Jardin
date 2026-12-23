'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { PageLoader, SessionGate } from '@/components/auth/session-gate';
import { ErrorScreen } from '@/components/errors/error-screen';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/routing';
import { getOnboardingStatus, type OnboardingStatus } from '@/lib/api/onboarding';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { endSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { SchoolForm } from './school-form';

/**
 * GTM — Blocking onboarding wizard. The SCHOOL_ADMIN cannot reach the app until
 * they confirm the name of their school and, if they wish, its colours and logo.
 */
export function OnboardingWizard() {
  return (
    <SessionGate>
      <Onboarding />
    </SessionGate>
  );
}

function Onboarding() {
  const router = useRouter();
  const t = useTranslations('onboarding');
  const token = useAuthStore((s) => s.accessToken);
  const isDirector = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  const load = useCallback(() => {
    setFailure(null);
    if (token) getOnboardingStatus(token).then(setStatus, setFailure);
  }, [token]);

  useEffect(load, [load]);

  const enterApp = useCallback(() => router.replace('/dashboard' as never), [router]);
  const isNotNeeded = !isDirector || status?.completed === true;

  useEffect(() => {
    if (isNotNeeded) enterApp();
  }, [isNotNeeded, enterApp]);

  if (failure) return <LoadFailure failure={failure} onRetry={load} />;
  if (isNotNeeded || !status) return <PageLoader />;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper-50 px-4 py-10">
      <div className="w-full max-w-xl space-y-6 rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
        <header className="space-y-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-navy-900">
            {t('title')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('intro')}</p>
        </header>
        <SchoolForm status={status} onSaved={enterApp} />
      </div>
      <SignOutButton />
    </main>
  );
}

function LoadFailure({ failure, onRetry }: { failure: unknown; onRetry: () => void }) {
  const t = useTranslations('onboarding');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();

  return (
    <ErrorScreen
      role="alert"
      className="min-h-screen bg-paper-50"
      title={t('loadFailed')}
      text={errorMessage(failure)}
    >
      <Button onClick={onRetry}>{tCommon('retry')}</Button>
      <SignOutButton />
    </ErrorScreen>
  );
}

function SignOutButton() {
  const t = useTranslations('errors.session');
  return (
    <Button variant="ghost" onClick={() => void endSession()}>
      {t('signOut')}
    </Button>
  );
}
