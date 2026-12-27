'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Globe } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { Link, usePathname } from '@/i18n/routing';
import { locales } from '@/i18n';
import { LANGUAGES } from '@/lib/i18n/languages';

/**
 * This page in the other languages, with what follows it in the address: the token of an
 * invitation, the page to open after signing in. Only the browser knows that part; the page the
 * server sends has the plain links.
 */
export function LanguageSwitcher() {
  return (
    <Suspense fallback={<LanguageLinks />}>
      <LanguageLinksOfThisAddress />
    </Suspense>
  );
}

function LanguageLinksOfThisAddress() {
  return <LanguageLinks query={useSearchParams()?.toString()} />;
}

/** Links rather than buttons, so that search engines find the page in the other languages. */
function LanguageLinks({ query }: { query?: string }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={t('siteLanguage')}
      className="inline-flex items-center gap-0.5 rounded-lg border border-hairline bg-sunken p-1"
    >
      <Globe className="mx-2 h-4 w-4 text-muted-foreground" aria-hidden />
      {locales.map((loc) => (
        <Link
          key={loc}
          href={query ? `${pathname}?${query}` : pathname}
          locale={loc}
          replace
          lang={loc}
          aria-label={LANGUAGES[loc].name}
          aria-current={locale === loc ? 'true' : undefined}
          // The same shape as the tabs of the application: a sunken track, the chosen one laid
          // on it like a card.
          className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            locale === loc
              ? 'bg-card text-foreground shadow-raised'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {LANGUAGES[loc].short}
        </Link>
      ))}
    </div>
  );
}
