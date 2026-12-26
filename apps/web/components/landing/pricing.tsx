import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import type { Route } from 'next';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

import { Eyebrow } from './atoms/eyebrow';
import { Section } from './atoms/section';
import { MODULES } from './modules';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';
import { TIERS } from './tiers';

/** The plans differ only by price and number of students: every school gets all of this. */
const INCLUDED = ['modules', 'imports', 'accounts', 'support'] as const;

export function Pricing() {
  const t = useTranslations('landing.pricing');
  return (
    <Section id="pricing" alt>
      <div className="mx-auto max-w-2xl text-center">
        <Eyebrow className="mb-4 justify-center">{t('eyebrow')}</Eyebrow>
        <h2 className={SECTION_TITLE}>{t('title')}</h2>
        <p className={SECTION_INTRO}>{t('subtitle')}</p>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TIERS.map(({ key, featured }) => (
          <div
            key={key}
            className={cn(
              'relative flex flex-col rounded-lg border bg-card',
              // The plan most schools take is told by its outline and by its words.
              featured ? 'border-2 border-primary' : 'border-hairline',
            )}
          >
            {featured && (
              <div className="absolute -top-3.5 start-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-night px-3 py-1 text-xs font-semibold text-on-night rtl:translate-x-1/2">
                {t('featuredLabel')}
              </div>
            )}
            {/* What a search engine is told about the plan is what this block says, and no more. */}
            <div className="flex flex-1 flex-col p-6 sm:p-8">
              <h3 className="text-xl font-semibold text-foreground">{t(`tiers.${key}.name`)}</h3>
              <div className="mt-6 flex flex-wrap items-baseline gap-x-2">
                <span className="text-5xl font-semibold text-foreground">
                  {t(`tiers.${key}.price`)}
                </span>
                <span className="text-sm text-muted-foreground">{t(`tiers.${key}.unit`)}</span>
              </div>
              <p className="mt-2 text-sm font-medium text-foreground">
                {t(`tiers.${key}.annualNote`)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{t(`tiers.${key}.limit`)}</p>
              <Button asChild variant={featured ? 'default' : 'outline'} className="mt-8">
                <Link href={'#demo-form' as Route}>{t('cta')}</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-12 max-w-3xl">
        <h3 className="text-center text-lg font-semibold text-foreground">
          {t('included.title')}
        </h3>
        <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {INCLUDED.map((key) => (
            <li key={key} className="flex items-start gap-3 text-muted-foreground">
              <Check className="mt-0.5 h-5 w-5 flex-none text-positive" aria-hidden />
              <span>{t(`included.${key}`, { count: MODULES.length })}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
