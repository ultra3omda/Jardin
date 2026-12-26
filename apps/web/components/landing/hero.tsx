import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Film } from '@/components/ui/film';
import { Link } from '@/i18n/routing';

import { PhoneCapture } from './capture';
import { Door } from './door';

const PHONE_WIDTH = 192;

/**
 * Top of the public site: what Klasso is, on the paper of the application, and beside it a
 * family at the door of the school with what they read on their phone. Nothing that is read
 * waits for a script or an entrance effect.
 */
export function Hero() {
  const t = useTranslations('landing.hero');
  const isArabic = useLocale() === 'ar';

  return (
    <section className="relative isolate overflow-hidden bg-page">
      <div className="container mx-auto grid items-center gap-12 px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:px-8">
        <div>
          <h1 className="text-balance font-display text-5xl font-semibold leading-[1.04] tracking-tight text-foreground sm:text-6xl xl:text-7xl rtl:font-display-ar rtl:leading-[1.25] rtl:tracking-normal">
            {t('title')}
          </h1>
          {/* What Klasso says of itself, in the two languages of the country. */}
          <p className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-lg font-medium text-primary sm:text-xl">
            <span>{t('tagline')}</span>
            <span
              lang={isArabic ? 'fr' : 'ar'}
              dir={isArabic ? 'ltr' : 'rtl'}
              className={isArabic ? 'font-sans' : 'font-display-ar text-xl sm:text-2xl'}
            >
              {t('taglineElsewhere')}
            </span>
          </p>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {t('description')}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href={'#demo-form' as Route}>{t('ctaPrimary')}</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href={'#day' as Route}>{t('ctaSecondary')}</Link>
            </Button>
          </div>
          <p className="mt-6 max-w-md text-sm text-muted-foreground">{t('installNote')}</p>
        </div>

        {/* The drawing reads from left to right in every language: the phone stays on the side
            where it hides nobody. */}
        <div
          dir="ltr"
          className="landing-arrival relative mx-auto w-full max-w-md pb-10 lg:max-w-lg"
        >
          <Door className="ms-auto w-[88%]">
            <Film
              name="scene-famille"
              pauseLabel={t('scenePause')}
              playLabel={t('scenePlay')}
              className="h-full"
              videoClassName="h-full object-cover object-[34%_50%]"
              buttonClassName="end-[14%]"
            />
          </Door>
          <PhoneCapture
            name="journee"
            width={PHONE_WIDTH}
            alt={t('capture')}
            isEager
            className="absolute bottom-0 start-0 w-32 sm:w-48"
          />
        </div>
      </div>
    </section>
  );
}
