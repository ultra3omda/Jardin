import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { CookieConsent } from '@/components/CookieConsent';
import { LEGAL_LINKS } from '@/components/landing/legal-links';
import { Notice } from '@/components/ui/notice';
import { defaultLocale, type Locale } from '@/i18n';
import { Link } from '@/i18n/routing';

/**
 * Public legal pages shell (privacy, terms, legal notice, cookies).
 * Accessible to everyone — outside (auth) and (app).
 */
export default function LegalLayout({
  children,
  params: { locale },
}: {
  children: ReactNode;
  params: { locale: Locale };
}) {
  setRequestLocale(locale);

  return <LegalShell>{children}</LegalShell>;
}

function LegalShell({ children }: { children: ReactNode }) {
  const t = useTranslations('landing.footer.legalLinks');
  const home = useTranslations('errors.page')('home');
  const appName = useTranslations('common')('appName');
  const isTranslated = useLocale() === defaultLocale;

  return (
    <>
      <div className="min-h-screen bg-page text-foreground">
        <header className="border-b border-hairline">
          <div className="container mx-auto flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center font-display text-xl font-semibold text-foreground rtl:font-display-ar rtl:text-2xl rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {appName}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {home}
            </Link>
          </div>
        </header>

        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          {isTranslated ? null : (
            <Notice announce={false} className="mx-auto mb-10 max-w-3xl">
              {t('inFrench')}
            </Notice>
          )}
          {children}
        </main>

        <footer className="border-t border-hairline">
          <div className="container mx-auto flex flex-wrap gap-x-6 px-4 py-4 text-sm sm:px-6 lg:px-8 text-muted-foreground">
            {LEGAL_LINKS.map(({ key, href }) => (
              <Link
                key={key}
                href={href}
                className="inline-flex min-h-11 items-center hover:text-primary hover:underline rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t(key)}
              </Link>
            ))}
          </div>
        </footer>
      </div>
      <CookieConsent />
    </>
  );
}
