import { Check } from 'lucide-react';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { MODULE_COUNT } from './modules';
import { PriceCalculator } from './price-calculator';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';
import { TIERS } from './tiers';

/** The plans differ only by price and number of students: every school gets all of this. */
const INCLUDED = ['modules', 'imports', 'accounts', 'support'] as const;

/** The price of the visitor's own school first, then the three plans it comes from. */
export function Pricing() {
  const t = useTranslations('landing.pricing');
  return (
    <Section id="pricing">
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle')}</p>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <PriceCalculator />
          <h3 className="mt-10 text-lg font-semibold text-foreground">{t('included.title')}</h3>
          <ul className="mt-4 space-y-3">
            {INCLUDED.map((key) => (
              <li key={key} className="flex items-start gap-3 text-muted-foreground">
                <Check className="mt-0.5 h-5 w-5 flex-none text-positive" aria-hidden />
                <span>{t(`included.${key}`, { count: MODULE_COUNT })}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-foreground">{t('plans')}</h3>
          <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
            {/* What a search engine is told about a plan is what its line says, and no more. */}
            {TIERS.map(({ key }) => (
              <li key={key} className="py-6">
                <h4 className="text-xl font-semibold text-foreground">{t(`tiers.${key}.name`)}</h4>
                <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-3xl font-semibold text-foreground">
                    {t(`tiers.${key}.price`)}
                  </span>
                  <span className="text-muted-foreground">{t(`tiers.${key}.unit`)}</span>
                </p>
                <p className="mt-1 font-medium text-foreground">{t(`tiers.${key}.annualNote`)}</p>
                <p className="mt-1 text-muted-foreground">{t(`tiers.${key}.limit`)}</p>
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" size="lg" className="mt-8 w-full sm:w-auto">
            <Link href={'#demo-form' as Route}>{t('cta')}</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}
