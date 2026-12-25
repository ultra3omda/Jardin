import type { Locale } from '@/i18n';

/** Each language under its own name: whoever looks for theirs may not read the others. */
export const LANGUAGES: Record<Locale, { short: string; name: string }> = {
  fr: { short: 'FR', name: 'Français' },
  en: { short: 'EN', name: 'English' },
  es: { short: 'ES', name: 'Español' },
  ar: { short: 'العربية', name: 'العربية' },
};
