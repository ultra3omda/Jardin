import type { Locale } from '@/i18n';
import type fr from '@/messages/fr/index';

/** A key that no text has does not compile: French is the reference for the keys. */
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof fr;
  }
}
