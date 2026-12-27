import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';

import { CookieConsent } from '@/components/CookieConsent';
import { PageTexts } from '@/components/i18n/page-texts';
import { LanguageSwitcher } from '@/components/landing/language-switcher';
import type { Locale } from '@/i18n';

import { KlassoName } from './_components/klasso-name';
import { WelcomePanel } from './_components/welcome-panel';

/** Reached from the site or from an e-mail, some with a personal link in the address. */
export const metadata: Metadata = { robots: { index: false } };

interface AuthLayoutProps {
  children: ReactNode;
  params: { locale: Locale };
}

/**
 * Around the sign-in: what Klasso is on one side of a wide screen, and on the other a form in
 * one column of 28 rem at most, laid on the paper.
 */
export default function AuthLayout({ children, params: { locale } }: AuthLayoutProps) {
  setRequestLocale(locale);

  return (
    <PageTexts locale={locale} domains={['auth', 'fields']}>
      <div className="grid min-h-screen grid-cols-1 bg-page lg:grid-cols-2">
        <WelcomePanel />
        <div className="flex flex-col p-4 sm:p-6 lg:p-10">
          <header className="flex items-center gap-4">
            <KlassoName />
            <div className="ms-auto">
              <LanguageSwitcher />
            </div>
          </header>
          <main className="flex flex-1 items-center justify-center py-6">
            <div className="w-full max-w-md">{children}</div>
          </main>
        </div>
      </div>
      <CookieConsent />
    </PageTexts>
  );
}
