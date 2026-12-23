import { render, type RenderResult } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';

import type { Locale } from '@/i18n';
import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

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

/** Names that keep their Latin letters in an Arabic text. */
const LATIN_NAMES =
  /support@klasso\.tn|Klasso|OVHcloud|Cloudflare|App Store|Google Play|PDF|CSV|PNG|JPEG|SVG/g;
const READ_ATTRIBUTES = ['aria-label', 'alt', 'title', 'placeholder'];

/**
 * Words in Latin letters that an Arabic reader or screen reader meets in `element`. Skips what
 * is announced as another language, such as the names in the language switcher.
 */
export function latinWords(element: Element): string[] {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('[lang]:not([lang="ar"])').forEach((foreign) => foreign.remove());
  const labels = READ_ATTRIBUTES.flatMap((name) =>
    Array.from(copy.querySelectorAll(`[${name}]`), (node) => node.getAttribute(name)),
  );
  const text = [copy.textContent, ...labels].join(' ').replace(LATIN_NAMES, ' ');
  return text.match(/[A-Za-zÀ-ÿ]{2,}/g) ?? [];
}
