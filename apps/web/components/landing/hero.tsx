import { useLocale, useTranslations } from 'next-intl';
import type { Route } from 'next';

import { Link } from '@/i18n/routing';
import { Film } from '@/components/ui/film';

/**
 * Top of the public site. Nothing that is read waits for a script or an entrance
 * effect: on a slow phone, that left an empty dark block for several seconds.
 */
export function Hero() {
  const t = useTranslations('landing.hero');
  const locale = useLocale();

  return (
    <section className="relative isolate overflow-hidden bg-navy-900">
      {/* Subtle grid overlay */}
      <div aria-hidden className="hero-grid absolute inset-0 pointer-events-none" />

      {/* Warm top-center glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full blur-3xl"
        style={{
          background: 'radial-gradient(ellipse, rgba(251,177,60,0.12) 0%, transparent 70%)',
        }}
      />

      <div className="container relative z-10 mx-auto px-4 py-20 sm:py-28 md:py-32">
        <div className="grid items-center gap-14 md:grid-cols-2">
          {/* ── Text column ── */}
          <div className={locale === 'ar' ? 'md:order-2' : ''}>
            {/* Label chip */}
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 backdrop-blur-sm">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: 'var(--brand-spark)' }}
              />
              <span className="text-xs text-white/70">{t('chip')}</span>
            </div>

            {/* Main heading */}
            <h1 className="font-display text-5xl font-medium leading-[1.06] tracking-tight text-white sm:text-6xl md:text-[4.25rem]">
              {t('title')}
              {/* Ambre accent subtitle */}
              <span className="mt-1 block">
                <span className="relative inline-block" style={{ color: 'var(--brand-spark)' }}>
                  {t('subtitle')}
                  <svg
                    aria-hidden
                    className="absolute -bottom-2 left-0 w-full"
                    height="6"
                    viewBox="0 0 200 6"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 5 Q50 1 100 4 Q150 7 200 3"
                      fill="none"
                      stroke="var(--brand-spark)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity="0.5"
                    />
                  </svg>
                </span>
              </span>
            </h1>

            {/* The title in the other language of the country, on the side of the rest */}
            <p
              className={`mt-4 ${
                locale === 'ar'
                  ? 'text-right font-sans text-xl italic'
                  : 'text-left font-display-ar text-2xl'
              }`}
              style={{ color: 'rgba(255,255,255,0.6)' }}
              lang={locale === 'ar' ? 'fr' : 'ar'}
              dir={locale === 'ar' ? 'ltr' : 'rtl'}
            >
              {t('subtitleAr')}
            </p>

            {/* Description */}
            <p
              className="mt-6 max-w-xl text-base leading-relaxed"
              style={{ color: 'rgba(255,255,255,0.72)' }}
            >
              {t('description')}
            </p>

            {/* CTAs */}
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href={'#demo-form' as Route}
                className="inline-flex h-12 items-center justify-center rounded-lg px-8 text-[15px] font-semibold transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  background: 'var(--brand-spark)',
                  color: 'var(--navy-900)',
                  boxShadow: '0 4px 24px rgba(251,177,60,0.28)',
                }}
              >
                {t('ctaPrimary')}
              </Link>
              <Link
                href={'/login' as Route}
                className="inline-flex h-12 items-center justify-center rounded-lg border px-8 text-[15px] font-medium text-white/75 transition hover:bg-white/5 hover:text-white"
                style={{ borderColor: 'rgba(255,255,255,0.13)' }}
              >
                {t('ctaSecondary')}
              </Link>
            </div>

            {/* Trust strip */}
            <p className="mt-8 text-[12px]" style={{ color: 'rgba(255,255,255,0.6)' }}>
              {t('installNote')}
            </p>
          </div>

          {/* ── A family at the gate of the school ── */}
          <div className={locale === 'ar' ? 'md:order-1' : ''}>
            <Film
              name="scene-famille"
              pauseLabel={t('scenePause')}
              playLabel={t('scenePlay')}
              className="mx-auto max-w-xl rounded-[1.75rem] border border-white/15 shadow-2xl shadow-black/40"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
