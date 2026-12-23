import { useTranslations } from 'next-intl';
import type { Route } from 'next';

import { Link } from '@/i18n/routing';

import { LanguageSwitcher } from './language-switcher';
import { PAGE_SECTIONS } from './page-sections';
import { SupportEmailLink } from './support-email-link';

const LEGAL_LINKS: ReadonlyArray<{ key: string; href: Route }> = [
  { key: 'privacy', href: '/legal/privacy' as Route },
  { key: 'terms', href: '/legal/terms' as Route },
  { key: 'legalNotice', href: '/legal/legal-notice' as Route },
  { key: 'cookies', href: '/legal/cookies' as Route },
];

const TITLE_CLASS = 'font-display text-sm font-semibold uppercase tracking-wider text-ink';

export function Footer() {
  const t = useTranslations('landing.footer');
  const tNav = useTranslations('landing.nav');

  return (
    <footer className="border-t border-paper-edge bg-paper-alt">
      <div className="container mx-auto px-4 py-16">
        <div className="grid gap-12 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="font-display text-2xl font-semibold text-ink">Klasso</p>
            <p className="mt-2 text-sm text-ink-muted">{t('tagline')}</p>
            <p className="mt-6 text-sm">
              <SupportEmailLink />
            </p>
          </div>

          <div>
            <h2 className={TITLE_CLASS}>{t('product')}</h2>
            <ul className="mt-4 space-y-2">
              {PAGE_SECTIONS.map((section) => (
                <li key={section} className="text-sm">
                  <Link href={`/#${section}`} className="text-ink-muted hover:text-terracotta">
                    {tNav(section)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={TITLE_CLASS}>{t('legalLinks.title')}</h2>
            <ul className="mt-4 space-y-2">
              {LEGAL_LINKS.map(({ key, href }) => (
                <li key={key} className="text-sm">
                  <Link href={href} className="text-ink-muted hover:text-terracotta">
                    {t(`legalLinks.${key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={TITLE_CLASS}>{t('language')}</h2>
            <div className="mt-4">
              <LanguageSwitcher />
            </div>
          </div>
        </div>

        <p className="mt-12 border-t border-paper-edge pt-6 text-xs text-ink-faded">
          {t('copyright')}
        </p>
      </div>
    </footer>
  );
}
