import 'i18next';

import type fr from '../lib/i18n/locales/fr';

/** A key that no text has does not compile: French is the reference for the keys. */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof fr };
    jsonFormat: 'v3';
  }
}
