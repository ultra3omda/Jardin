'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { SchoolMark } from '@/components/app-shell/school-mark';
import { ErrorScreen } from '@/components/errors/error-screen';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { keepSessionAlive } from '@/lib/auth/keep-session-alive';
import { endSession, isSessionOver, renewSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import { cn } from '@/lib/utils';

/** A wait shorter than this shows the paper and the mark of Klasso, and nothing that turns. */
const WHEEL_AFTER_MS = 1_000;

/**
 * Shows what it contains while the person is signed in, and keeps them signed
 * in for as long as it is there. Otherwise: a loader while the session opens or
 * the login page loads, and a way to try again when the server is out of reach,
 * whether to open the session or to end it.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const isOpen = useAuthStore((s) => s.currentToken !== null);
  const signOutFailure = useAuthStore((s) => s.signOutFailure);
  const [failure, setFailure] = useState<unknown>(null);

  // A refusal is not a failure to report: the login page is loading.
  const report = useCallback(
    (error: unknown) => setFailure(isSessionOver(error) ? null : error),
    [],
  );

  useEffect(() => keepSessionAlive(report), [report]);

  useEffect(() => {
    if (isOpen) setFailure(null);
  }, [isOpen]);

  if (isOpen) return <>{children}</>;
  if (signOutFailure) return <StillSignedIn failure={signOutFailure} />;
  if (failure) return <Unreachable failure={failure} onFailure={report} />;
  return <PageLoader />;
}

/** The wait before the entry: the paper of every page, and the mark of Klasso. */
export function PageLoader() {
  const t = useTranslations('common');
  const isLong = useDelayedFlag(true, { delayMs: WHEEL_AFTER_MS });
  return (
    <div
      role="status"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-page"
    >
      <SchoolMark logoUrl={null} />
      <Loader2
        className={cn(
          'h-6 w-6 text-muted-foreground motion-safe:animate-spin',
          !isLong && 'invisible',
        )}
        aria-hidden="true"
      />
      <span className="sr-only">{t('loading')}</span>
    </div>
  );
}

interface UnreachableProps {
  failure: unknown;
  onFailure: (error: unknown) => void;
}

function Unreachable({ failure, onFailure }: UnreachableProps) {
  const t = useTranslations('errors.session');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const [isRetrying, setRetrying] = useState(false);

  async function retry(): Promise<void> {
    setRetrying(true);
    try {
      await renewSession();
    } catch (error) {
      onFailure(error);
    } finally {
      setRetrying(false);
    }
  }

  return (
    <ErrorScreen
      role="alert"
      className="min-h-screen bg-page"
      title={t('title')}
      text={`${errorMessage(failure)} ${t('kept')}`}
    >
      <Button onClick={() => void retry()} loading={isRetrying}>
        {tCommon('retry')}
      </Button>
      <Button variant="ghost" onClick={() => void endSession()}>
        {t('signOut')}
      </Button>
    </ErrorScreen>
  );
}

/** Shown instead of the login page: from there, the next person would be let in. */
function StillSignedIn({ failure }: { failure: unknown }) {
  const t = useTranslations('errors.session');
  const errorMessage = useErrorMessage();

  return (
    <ErrorScreen
      role="alert"
      className="min-h-screen bg-page"
      title={t('stillSignedIn')}
      text={errorMessage(failure)}
    >
      <Button onClick={() => void endSession()}>{t('signOut')}</Button>
    </ErrorScreen>
  );
}
