import { useTranslations } from 'next-intl';
import type { Route } from 'next';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';

import { ZelligePattern } from './atoms/zellige-pattern';
import { SECTION_INTRO } from './section-heading';

export function CtaFinal() {
  const t = useTranslations('landing.ctaFinal');
  return (
    <section className="relative isolate overflow-hidden bg-sunken">
      <ZelligePattern opacity={0.09} />
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center sm:py-28">
        <h2 className="mx-auto max-w-3xl font-display text-3xl font-medium tracking-tight text-foreground sm:text-5xl rtl:font-display-ar rtl:text-4xl rtl:font-semibold rtl:leading-snug sm:rtl:text-6xl sm:rtl:leading-snug">
          {t('title')}
        </h2>
        <p className={SECTION_INTRO}>{t('subtitle')}</p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href={'#demo-form' as Route}>{t('ctaPrimary')}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={'/login' as Route}>{t('ctaSecondary')}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
