'use client';

import { NextIntlClientProvider, useLocale, type Messages } from 'next-intl';
import { lazy, Suspense, useEffect, type ReactNode } from 'react';

import type { Locale } from '@/i18n';

/** All the texts of a language in one file, which the browser keeps from one page to the next. */
const FILES: Record<Locale, () => Promise<{ default: Messages }>> = {
  fr: () => import('@/messages/fr/typeset'),
  en: () => import('@/messages/en/index'),
  es: () => import('@/messages/es/index'),
  ar: () => import('@/messages/ar/index'),
};

const providerFor = (locale: Locale) =>
  lazy(async () => {
    const { default: messages } = await FILES[locale]();
    return {
      default: function AllTexts({ children }: { children: ReactNode }) {
        return (
          <NextIntlClientProvider locale={locale} messages={messages}>
            {children}
          </NextIntlClientProvider>
        );
      },
    };
  });

const PROVIDERS: Record<Locale, ReturnType<typeof providerFor>> = {
  fr: providerFor('fr'),
  en: providerFor('en'),
  es: providerFor('es'),
  ar: providerFor('ar'),
};

/** Asks for the file at once, while the session opens: `AppTexts` then has nothing to wait for. */
export function useAppTextsEarly(): void {
  const locale = useLocale();
  useEffect(() => {
    // Without network, `AppTexts` asks again and is the one that says so.
    FILES[locale]().catch(() => undefined);
  }, [locale]);
}

interface AppTextsProps {
  /** Shown while the file comes. */
  loader: ReactNode;
  children: ReactNode;
}

/**
 * Gives the pages of the back-office all their texts. A file that does not come is a missing part
 * of the site, like the code of a page: the nearest error page says what to do.
 */
export function AppTexts({ loader, children }: AppTextsProps) {
  const Provider = PROVIDERS[useLocale()];
  return (
    <Suspense fallback={loader}>
      <Provider>{children}</Provider>
    </Suspense>
  );
}
