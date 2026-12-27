import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';

import { SchoolRooms } from './school-rooms';

/**
 * Top of the public site: what Klasso is in one line, then the whole school, open like a
 * doll's house, with what Klasso looks after in each room. Nothing that is read waits for a
 * script or an entrance effect.
 */
export function Hero() {
  const t = useTranslations('landing.hero');
  const isArabic = useLocale() === 'ar';

  return (
    <section className="relative isolate overflow-hidden bg-primary/10">
      {/* The ground on which the school stands, in the colour of the section that follows. */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-sunken sm:h-28" />
      <div className="container mx-auto px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-10 lg:px-8">
        <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[6fr_5fr] lg:items-end">
          <div>
            <h1 className="text-balance font-display text-5xl font-semibold leading-[1.04] tracking-tight text-foreground sm:text-6xl xl:text-7xl rtl:font-display-ar rtl:leading-[1.25] rtl:tracking-normal">
              {t('title')}
            </h1>
            {/* What Klasso says of itself, in the two languages of the country. */}
            <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-lg font-medium text-primary sm:text-xl">
              <span>{t('tagline')}</span>
              <span
                lang={isArabic ? 'fr' : 'ar'}
                dir={isArabic ? 'ltr' : 'rtl'}
                className={isArabic ? 'font-sans' : 'font-display-ar text-xl sm:text-2xl'}
              >
                {t('taglineElsewhere')}
              </span>
            </p>
          </div>
          <div>
            <p className="max-w-xl text-lg leading-relaxed text-foreground">{t('description')}</p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href={'#demo-form' as Route}>{t('ctaPrimary')}</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link href={'#day' as Route}>{t('ctaSecondary')}</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{t('installNote')}</p>
          </div>
        </div>
        <div className="mt-8 lg:mt-6">
          <SchoolRooms />
        </div>
      </div>
    </section>
  );
}
