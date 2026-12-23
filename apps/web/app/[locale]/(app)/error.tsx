'use client';

import { useTranslations } from 'next-intl';

import { CrashScreen } from '@/components/errors/crash-screen';
import { Button } from '@/components/ui/button';
import { Link, usePathname } from '@/i18n/routing';
import { queryClient } from '@/lib/api/query-client';

interface BackOfficeErrorProps {
  error: Error;
  reset: () => void;
}

/** A page of the back-office that crashed. The menu stays, and opens the others. */
export default function BackOfficeError({ error, reset }: BackOfficeErrorProps) {
  const t = useTranslations('errors.page');
  const isDashboard = usePathname() === '/dashboard';

  function retry(): void {
    // The page would crash again on the same answers.
    queryClient.removeQueries({ type: 'inactive' });
    reset();
  }

  return (
    <CrashScreen error={error} onRetry={retry}>
      {!isDashboard && (
        <Button variant="outline" asChild>
          <Link href="/dashboard">{t('dashboard')}</Link>
        </Button>
      )}
    </CrashScreen>
  );
}
