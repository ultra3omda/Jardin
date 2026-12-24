import { NextIntlClientProvider } from 'next-intl';
import { Fragment, type ComponentType, type ReactElement, type ReactNode } from 'react';

import type { Locale } from '@/i18n';
import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

export const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];
export const MESSAGES = { fr, en, es, ar };

function fail(error: Error): never {
  throw error;
}

/** `ui` with the real texts of a language; a missing text fails the test. */
export function inLocale(ui: ReactElement, locale: Locale): ReactElement {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone="Africa/Tunis"
      onError={fail}
    >
      {ui}
    </NextIntlClientProvider>
  );
}

/** What a test puts around its component, itself inside the French texts: see `vitest.setup.ts`. */
export function insideFrench(Wrapper: ComponentType<{ children: ReactNode }> = Fragment) {
  return function InFrench({ children }: { children: ReactNode }) {
    return inLocale(<Wrapper>{children}</Wrapper>, 'fr');
  };
}

/** Names that keep their Latin letters in an Arabic text. */
const LATIN_NAMES =
  /support@klasso\.tn|Klasso|OVHcloud|Cloudflare|App Store|Google Play|PDF|CSV|Excel|PNG|JPEG|WebP|SVG|ICO/g;
const READ_ATTRIBUTES = ['aria-label', 'alt', 'title', 'placeholder'];

/** Announced as another language, such as the names in the language switcher; keys to press. */
const LATIN_ON_PURPOSE = '[lang]:not([lang="ar"]), kbd';

/** Written in the page for the browser. */
const READ_BY_NOBODY = 'script, style';

/** Words in Latin letters that an Arabic reader or screen reader meets in `element`. */
export function latinWords(element: Element): string[] {
  const copy = element.cloneNode(true) as Element;
  const others = copy.querySelectorAll(`${LATIN_ON_PURPOSE}, ${READ_BY_NOBODY}`);
  others.forEach((other) => other.remove());
  const labels = READ_ATTRIBUTES.flatMap((name) =>
    Array.from(copy.querySelectorAll(`[${name}]`), (node) => node.getAttribute(name)),
  );
  const text = [copy.textContent, ...labels].join(' ').replace(LATIN_NAMES, ' ');
  return text.match(/[A-Za-zÀ-ÿ]{2,}/g) ?? [];
}
