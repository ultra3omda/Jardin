'use client';

import { BookOpenText, Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { LanguageSwitcher } from '@/components/landing/language-switcher';
import { PAGE_SECTIONS } from '@/components/landing/page-sections';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

const MENU_ID = 'landing-menu';

/** A link of the bar: ink, the colour of the action under the pointer, a ring under the keyboard. */
const BAR_LINK =
  'inline-flex min-h-11 items-center whitespace-nowrap rounded-sm text-sm font-medium text-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/**
 * The way to the demo form, at hand all along the page. It is outlined: the filled button of
 * a screen is the one of the section being read.
 */
const DEMO_LINK = 'border-primary text-primary';

export function TopNav() {
  const t = useTranslations('landing.nav');
  const tCommon = useTranslations('common');
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 80);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b bg-page text-foreground',
        // Once the page has moved under it, the bar is lifted off the paper.
        scrolled ? 'border-hairline shadow-raised' : 'border-transparent',
      )}
    >
      <div className="container mx-auto flex h-16 items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-spark text-card">
            <BookOpenText className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold rtl:font-display-ar rtl:text-2xl">
            {tCommon('appName')}
          </span>
        </Link>

        <nav aria-label={t('label')} className="ms-auto hidden items-center gap-5 lg:flex">
          {PAGE_SECTIONS.map((section) => (
            <a key={section} href={`#${section}`} className={BAR_LINK}>
              {t(section)}
            </a>
          ))}
        </nav>

        {/* Wide screens only: below, these are in the drawer. */}
        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
          <Link href="/login" className={BAR_LINK}>
            {t('login')}
          </Link>
          <Button asChild variant="outline" className={DEMO_LINK}>
            <a href="#demo-form">{t('demo')}</a>
          </Button>
        </div>

        {/* Mobile: a single compact CTA + the hamburger. Keeps the bar within
            the viewport width (no horizontal overflow). */}
        <div className="ms-auto flex items-center gap-1 lg:hidden">
          <Button asChild variant="outline" className={cn(DEMO_LINK, 'px-3')}>
            <a href="#demo-form">{t('demoShort')}</a>
          </Button>
          <button
            type="button"
            aria-label={t('label')}
            aria-expanded={mobileOpen}
            aria-controls={MENU_ID}
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-md p-3 hover:bg-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id={MENU_ID}
          aria-label={t('label')}
          className="border-t border-hairline bg-page px-4 pb-4 pt-2 sm:px-6 lg:hidden"
        >
          {PAGE_SECTIONS.map((section) => (
            <a
              key={section}
              href={`#${section}`}
              onClick={() => setMobileOpen(false)}
              className={cn(BAR_LINK, 'flex')}
            >
              {t(section)}
            </a>
          ))}
          <Link href="/login" onClick={() => setMobileOpen(false)} className={cn(BAR_LINK, 'flex')}>
            {t('login')}
          </Link>
          <div className="pt-3">
            <LanguageSwitcher />
          </div>
        </nav>
      )}
    </header>
  );
}
