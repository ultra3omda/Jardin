import { intlLocaleOf, languageName } from '@ecole-saas/shared';

import type { Locale } from '@/i18n';

/** « Arabe », for a heading or a fact: the shared name is the one that a sentence uses. */
export function languageTitle(code: string, locale: Locale): string {
  const name = languageName(code, locale);
  return name.charAt(0).toLocaleUpperCase(intlLocaleOf(locale)) + name.slice(1);
}
