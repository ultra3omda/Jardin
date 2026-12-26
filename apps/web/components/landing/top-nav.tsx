'use client';

import { BookOpenText, Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { LanguageSwitcher } from '@/components/landing/language-switcher';
import { PAGE_SECTIONS } from '@/components/landing/page-sections';
import { Link } from '@/i18n/routing';

const MENU_ID = 'landing-menu';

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
      className={`sticky top-0 z-50 transition ${
        scrolled
          ? 'bg-navy-900/95 backdrop-blur-md text-white border-b border-white/5'
          : 'bg-transparent text-ink-900'
      }`}
    >
      <div className="container mx-auto flex h-16 items-center gap-3 px-4 sm:gap-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-spark text-white">
            <BookOpenText className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold">{tCommon('appName')}</span>
        </Link>

        <nav aria-label={t('label')} className="ms-auto hidden items-center gap-5 text-sm lg:flex">
          {PAGE_SECTIONS.map((section) => (
            <a
              key={section}
              href={`#${section}`}
              className="whitespace-nowrap opacity-90 hover:opacity-100"
            >
              {t(section)}
            </a>
          ))}
        </nav>

        {/* Wide screens only: below, these are in the drawer. */}
        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
          <Link href="/login" className="whitespace-nowrap text-sm opacity-90 hover:opacity-100">
            {t('login')}
          </Link>
          <a
            href="#demo-form"
            className="whitespace-nowrap rounded-full bg-ambre-500 px-4 py-1.5 text-sm font-semibold text-white shadow-md hover:bg-ambre-600"
          >
            {t('demo')}
          </a>
        </div>

        {/* Mobile: a single compact CTA + the hamburger. Keeps the bar within
            the viewport width (no horizontal overflow). */}
        <div className="ms-auto flex items-center gap-1 lg:hidden">
          <a
            href="#demo-form"
            className="whitespace-nowrap rounded-full bg-ambre-500 px-3 py-1.5 text-xs font-semibold text-white shadow-md hover:bg-ambre-600"
          >
            {t('demoShort')}
          </a>
          <button
            type="button"
            aria-label={t('label')}
            aria-expanded={mobileOpen}
            aria-controls={MENU_ID}
            onClick={() => setMobileOpen((v) => !v)}
            className="p-3"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id={MENU_ID}
          aria-label={t('label')}
          className="space-y-3 bg-navy-900 px-4 pb-4 pt-2 text-white lg:hidden"
        >
          {PAGE_SECTIONS.map((section) => (
            <a
              key={section}
              href={`#${section}`}
              onClick={() => setMobileOpen(false)}
              className="block py-2"
            >
              {t(section)}
            </a>
          ))}
          <Link href="/login" onClick={() => setMobileOpen(false)} className="block py-2">
            {t('login')}
          </Link>
          <div className="pt-2">
            <LanguageSwitcher />
          </div>
        </nav>
      )}
    </header>
  );
}
