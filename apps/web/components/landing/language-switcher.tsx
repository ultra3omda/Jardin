'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Globe } from 'lucide-react';

import { Link, usePathname } from '@/i18n/routing';
import { locales, type Locale } from '@/i18n';

const LANGUAGES: Record<Locale, { short: string; name: string }> = {
  fr: { short: 'FR', name: 'Français' },
  en: { short: 'EN', name: 'English' },
  es: { short: 'ES', name: 'Español' },
  ar: { short: 'العربية', name: 'العربية' },
};

/** Links rather than buttons, so that search engines find the page in the other languages. */
export function LanguageSwitcher() {
  const t = useTranslations('landing.languageSwitcher');
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="inline-flex items-center gap-1 rounded-md border bg-background p-1"
    >
      <Globe className="ms-2 h-4 w-4 text-muted-foreground" aria-hidden />
      {locales.map((loc) => (
        <Link
          key={loc}
          href={pathname}
          locale={loc}
          replace
          lang={loc}
          aria-label={LANGUAGES[loc].name}
          aria-current={locale === loc ? 'true' : undefined}
          className={`rounded px-2.5 py-1 text-sm font-medium transition ${
            locale === loc
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {LANGUAGES[loc].short}
        </Link>
      ))}
    </div>
  );
}
