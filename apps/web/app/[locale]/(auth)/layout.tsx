import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';

import { CookieConsent } from '@/components/CookieConsent';
import { PageTexts } from '@/components/i18n/page-texts';
import type { Locale } from '@/i18n';

import { WelcomePanel } from './_components/welcome-panel';

/** Reached from the site or from an e-mail, some with a personal link in the address. */
export const metadata: Metadata = { robots: { index: false } };

interface AuthLayoutProps {
  children: ReactNode;
  params: { locale: Locale };
}

/** Around the sign-in: what Klasso is on one side of a wide screen, a form on the other. */
export default function AuthLayout({ children, params: { locale } }: AuthLayoutProps) {
  setRequestLocale(locale);

  return (
    <PageTexts locale={locale} domains={['auth', 'fields']}>
      <div className="grid min-h-screen grid-cols-1 bg-paper-50 md:grid-cols-2">
        <WelcomePanel />
        <main className="flex items-center justify-center p-6 md:p-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
        <CookieConsent />
      </div>
    </PageTexts>
  );
}
