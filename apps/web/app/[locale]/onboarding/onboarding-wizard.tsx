'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { SchoolMark } from '@/components/app-shell/school-mark';
import { PageLoader, SessionGate } from '@/components/auth/session-gate';
import { ErrorScreen } from '@/components/errors/error-screen';
import { Button } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { PAGE_TITLE_CLASS } from '@/components/ui/page-header';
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
  const [isSaved, setSaved] = useState(false);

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
  if (isSaved) return <SchoolReady onOpen={enterApp} />;

  return (
    // One column on the paper, as the sign-in that led here: the fields are its only white.
    <main className="flex min-h-screen flex-col items-center gap-6 bg-page px-4 py-8 sm:py-12">
      <div className="w-full max-w-xl space-y-8">
        <header className="space-y-3">
          <SchoolMark logoUrl={null} />
          <h1 className={PAGE_TITLE_CLASS}>{t('title')}</h1>
          <p className="text-base leading-6 text-muted-foreground">{t('intro')}</p>
        </header>
        <SchoolForm status={status} onSaved={() => setSaved(true)} />
      </div>
      <SignOutButton />
    </main>
  );
}

/** Width of the picture of the school that is ready, in pixels. */
const READY_PICTURE_WIDTH = 200;

/** The school is saved: said with its picture, before the app opens on an empty dashboard. */
function SchoolReady({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations('onboarding');
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-page px-4 py-10">
      <div role="status" className="flex w-full max-w-md flex-col items-center gap-4 text-center">
        <Illustration name="ecole-prete" width={READY_PICTURE_WIDTH} />
        <h1 className={PAGE_TITLE_CLASS}>{t('readyTitle')}</h1>
        <p className="text-base leading-6 text-muted-foreground">{t('readyText')}</p>
        <Button onClick={onOpen} className="mt-2 w-full sm:w-auto">
          {t('open')}
        </Button>
      </div>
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
      className="min-h-screen bg-page"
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
