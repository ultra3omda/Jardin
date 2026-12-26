import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { ErrorScreen } from '@/components/errors/error-screen';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: `${t('errors.page.notFoundTitle')} — ${t('common.appName')}` };
}

export default function NotFound() {
  const t = useTranslations('errors.page');

  return (
    <main>
      <ErrorScreen
        className="min-h-screen bg-paper-50"
        title={t('notFoundTitle')}
        text={t('notFoundText')}
        illustration="page-introuvable"
      >
        <Button asChild>
          <Link href="/">{t('home')}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">{t('dashboard')}</Link>
        </Button>
      </ErrorScreen>
    </main>
  );
}
