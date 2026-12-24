import { defineRouting } from 'next-intl/routing';

import { defaultLocale, locales } from '@/i18n';

const ONE_YEAR_IN_SECONDS = 365 * 24 * 60 * 60;

/**
 * How the language shows in the addresses. The middleware and the links share it, so that both
 * remember the language of a visitor for as long: without a duration, the browser forgets it
 * as soon as it is closed.
 */
export const routing = defineRouting({
  locales: [...locales],
  defaultLocale,
  localePrefix: 'always',
  localeCookie: { maxAge: ONE_YEAR_IN_SECONDS },
});
