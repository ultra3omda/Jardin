import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';

import { LanguageSwitcher } from './language-switcher';
import { LEGAL_LINKS } from './legal-links';
import { PAGE_SECTIONS } from './page-sections';
import { SupportEmailLink } from './support-email-link';

const TITLE_CLASS = 'text-sm font-semibold text-foreground';
const LINK_CLASS =
  'inline-flex min-h-11 items-center rounded-sm text-sm text-muted-foreground hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-8';

export function Footer() {
  const t = useTranslations('landing.footer');
  const tNav = useTranslations('landing.nav');
  const tCommon = useTranslations('common');

  return (
    <footer className="border-t border-hairline bg-sunken">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid gap-12 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="font-display text-2xl font-semibold text-foreground rtl:font-display-ar rtl:text-3xl">
              {tCommon('appName')}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{t('tagline')}</p>
            <p className="mt-6 text-sm">
              <SupportEmailLink />
            </p>
          </div>

          <div>
            <h2 className={TITLE_CLASS}>{t('product')}</h2>
            <ul className="mt-3">
              {PAGE_SECTIONS.map((section) => (
                <li key={section}>
                  <Link href={`/#${section}`} className={LINK_CLASS}>
                    {tNav(section)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={TITLE_CLASS}>{t('legalLinks.title')}</h2>
            <ul className="mt-3">
              {LEGAL_LINKS.map(({ key, href }) => (
                <li key={key}>
                  <Link href={href} className={LINK_CLASS}>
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

        <p className="mt-12 border-t border-hairline pt-6 text-sm text-muted-foreground">
          {t('copyright')}
        </p>
      </div>
    </footer>
  );
}
