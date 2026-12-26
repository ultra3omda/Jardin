import { useLocale, useTranslations } from 'next-intl';
import type { Route } from 'next';

import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { Film } from '@/components/ui/film';

/** On the dark band, the ring of the keyboard is as pale as the text, and stands off the band. */
const FOCUS_ON_NIGHT = 'focus-visible:ring-on-night focus-visible:ring-offset-night';

/**
 * Top of the public site. Nothing that is read waits for a script or an entrance
 * effect: on a slow phone, that left an empty dark block for several seconds.
 */
export function Hero() {
  const t = useTranslations('landing.hero');
  const locale = useLocale();

  return (
    <section className="relative isolate overflow-hidden bg-night text-on-night">
      <div aria-hidden className="hero-grid pointer-events-none absolute inset-0" />

      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 md:py-32">
        <div className="grid items-center gap-14 md:grid-cols-2">
          {/* ── Text column ── */}
          <div className={locale === 'ar' ? 'md:order-2' : ''}>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full bg-night-active px-3.5 py-1.5">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-spark" />
              <span className="text-xs font-semibold text-on-night">{t('chip')}</span>
            </div>

            <h1 className="font-display text-5xl font-medium leading-[1.06] tracking-tight sm:text-6xl md:text-[4.25rem] rtl:font-display-ar rtl:text-6xl rtl:font-semibold rtl:leading-[1.2] sm:rtl:text-7xl md:rtl:text-7xl">
              {t('title')}
              <span className="mt-1 block">
                <span className="relative inline-block">
                  {t('subtitle')}
                  {/* The stroke of a pen under the words: coral decorates, the words stay in ink. */}
                  <svg
                    aria-hidden
                    className="absolute -bottom-2 start-0 w-full text-spark"
                    height="6"
                    viewBox="0 0 200 6"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 5 Q50 1 100 4 Q150 7 200 3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </span>
            </h1>

            {/* The title in the other language of the country, on the side of the rest */}
            <p
              className={`mt-5 text-end text-on-night-muted ${
                locale === 'ar' ? 'font-sans text-xl italic' : 'font-display-ar text-2xl'
              }`}
              lang={locale === 'ar' ? 'fr' : 'ar'}
              dir={locale === 'ar' ? 'ltr' : 'rtl'}
            >
              {t('subtitleAr')}
            </p>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-on-night-muted">
              {t('description')}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              {/* On the night band the colour that acts would not stand out from the background:
                  the main button is filled with the card colour, and written in the action colour. */}
              <Button
                asChild
                size="lg"
                className={`bg-card text-primary hover:bg-page active:bg-sunken ${FOCUS_ON_NIGHT}`}
              >
                <Link href={'#demo-form' as Route}>{t('ctaPrimary')}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className={`border-on-night-muted bg-transparent text-on-night hover:bg-night-active ${FOCUS_ON_NIGHT}`}
              >
                <Link href={'/login' as Route}>{t('ctaSecondary')}</Link>
              </Button>
            </div>

            <p className="mt-8 text-sm text-on-night-muted">{t('installNote')}</p>
          </div>

          {/* ── A family at the gate of the school ── */}
          <div className={`landing-arrival ${locale === 'ar' ? 'md:order-1' : ''}`}>
            <Film
              name="scene-famille"
              pauseLabel={t('scenePause')}
              playLabel={t('scenePlay')}
              className="mx-auto max-w-xl rounded-2xl border border-night-active shadow-modal"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
