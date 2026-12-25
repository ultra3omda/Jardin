import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

import { defaultLocale, locales, type Locale } from '@/i18n';

/**
 * Every text of a language, for what the server writes. A browser only gets those it needs, see
 * `components/i18n`. Kept apart from the list of the languages, which the middleware reads too:
 * it would carry all the texts along.
 */
const MESSAGES = {
  fr: () => import('@/messages/fr/typeset'),
  en: () => import('@/messages/en/index'),
  es: () => import('@/messages/es/index'),
  ar: () => import('@/messages/ar/index'),
};

export default getRequestConfig(async ({ requestLocale }) => {
  // The locale of the address, see `middleware.ts`.
  const locale = ((await requestLocale) ?? defaultLocale) as Locale;
  if (!locales.includes(locale)) notFound();
  return { locale, messages: (await MESSAGES[locale]()).default };
});
