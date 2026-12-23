import { render, type RenderResult } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';

import type { Locale } from '@/i18n';
import ar from '@/messages/ar.json';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import fr from '@/messages/fr.json';

export const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];
export const MESSAGES = { fr, en, es, ar };

/** Renders with the real texts of a language; a missing text fails the test. */
export function renderInLocale(ui: ReactElement, locale: Locale): RenderResult {
  return render(inLocale(ui, locale));
}

export function inLocale(ui: ReactElement, locale: Locale): ReactElement {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone="Africa/Tunis"
      onError={(error) => {
        throw error;
      }}
    >
      {ui}
    </NextIntlClientProvider>
  );
}

/** Words in Latin letters, apart from names that have no Arabic form on the site. */
export function latinWords(element: Element, allowed: RegExp = /support@klasso\.tn/g): string[] {
  const text = (element.textContent ?? '').replace(allowed, ' ');
  return text.match(/[A-Za-zÀ-ÿ]{2,}/g) ?? [];
}
