import { defaultLocale, type Locale } from '@/i18n';

/** Each language under its own name: whoever looks for theirs may not read the others. */
export const LANGUAGES: Record<Locale, { short: string; name: string }> = {
  fr: { short: 'FR', name: 'Français' },
  en: { short: 'EN', name: 'English' },
  es: { short: 'ES', name: 'Español' },
  ar: { short: 'العربية', name: 'العربية' },
};

/**
 * The language somebody chose for their account. An account is in French until then: French says
 * nothing, and the pages stay in the language they are read in.
 */
export function chosenLanguage({ locale }: { locale?: Locale }): Locale | undefined {
  return locale === defaultLocale ? undefined : locale;
}
