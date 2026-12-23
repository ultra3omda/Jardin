'use client';

import * as Sentry from '@sentry/nextjs';
import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { ErrorScreen } from './error-screen';

interface CrashScreenProps {
  error: Error;
  /** Shows the page again. Without it, the browser loads the address again. */
  onRetry?: () => void;
  /** The other ways out. */
  children: ReactNode;
  className?: string;
}

/** Takes the place of a page that crashed, and reports the crash. */
export function CrashScreen({ error, onRetry, children, className }: CrashScreenProps) {
  const t = useTranslations('errors.page');
  const tCommon = useTranslations('common');
  // An update of Klasso removes the files of the previous version: a page opened
  // before it will never get them, only a new page can.
  const isPartMissing = error.name === 'ChunkLoadError';
  const canRetry = onRetry && !isPartMissing;

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <ErrorScreen
      role="alert"
      className={className}
      title={t(isPartMissing ? 'partMissingTitle' : 'crashTitle')}
      text={t(isPartMissing ? 'partMissingText' : 'crashText')}
    >
      {canRetry ? (
        <Button onClick={onRetry}>{tCommon('retry')}</Button>
      ) : (
        <Button onClick={() => window.location.reload()}>{t('reload')}</Button>
      )}
      {children}
    </ErrorScreen>
  );
}
