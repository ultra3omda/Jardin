/**
 * i18n configuration. Sub-paths /fr (default), /en, /es, /ar (RTL).
 * RTL is derived from the locale in app/[locale]/layout.tsx (dir="rtl" for ar).
 */
export const locales = ['fr', 'en', 'es', 'ar'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'fr';
