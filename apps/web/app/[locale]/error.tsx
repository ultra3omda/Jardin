'use client';

import { useLocale, useTranslations } from 'next-intl';

import { CrashScreen } from '@/components/errors/crash-screen';
import { Button } from '@/components/ui/button';

/** A crash outside the back-office, or in the frame of the back-office itself. */
export default function SiteError({ error }: { error: Error }) {
  const t = useTranslations('errors.page');
  const locale = useLocale();

  return (
    <CrashScreen error={error} className="min-h-screen bg-paper-50">
      <Button variant="outline" asChild>
        {/* A plain link: the home page starts afresh, even if it is the one that crashed. */}
        <a href={`/${locale}`}>{t('home')}</a>
      </Button>
    </CrashScreen>
  );
}
