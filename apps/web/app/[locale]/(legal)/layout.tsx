import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { CookieConsent } from '@/components/CookieConsent';
import { LEGAL_LINKS } from '@/components/landing/legal-links';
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
      <div className="min-h-screen bg-paper text-ink">
        <header className="border-b border-paper-edge">
          <div className="container mx-auto flex items-center justify-between px-4 py-5">
            <Link href="/" className="font-display text-xl font-semibold text-ink">
              {appName}
            </Link>
            <Link href="/" className="text-sm text-terracotta hover:underline">
              {home}
            </Link>
          </div>
        </header>

        <main className="container mx-auto px-4 py-12 sm:py-16">
          {isTranslated ? null : (
            <p className="mx-auto mb-10 max-w-3xl rounded-lg bg-paper-alt px-4 py-3 text-sm text-ink-muted">
              {t('inFrench')}
            </p>
          )}
          {children}
        </main>

        <footer className="border-t border-paper-edge">
          <div className="container mx-auto flex flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-muted">
            {LEGAL_LINKS.map(({ key, href }) => (
              <Link key={key} href={href} className="hover:text-terracotta">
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
