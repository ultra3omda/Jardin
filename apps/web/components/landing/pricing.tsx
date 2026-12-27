import { Check } from 'lucide-react';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { MODULE_COUNT } from './modules';
import { PricePlanner } from './price-planner';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

/** The plans differ only by price and number of students: every school gets all of this. */
const INCLUDED = ['modules', 'imports', 'accounts', 'support'] as const;

/** The price of the visitor's own school first, then the three plans it comes from. */
export function Pricing() {
  const t = useTranslations('landing.pricing');
  return (
    <Section id="pricing">
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle')}</p>

      <PricePlanner>
        <div>
          <h3 className="text-lg font-semibold text-foreground">{t('included.title')}</h3>
          <ul className="mt-4 space-y-3">
            {INCLUDED.map((key) => (
              <li key={key} className="flex items-start gap-3 text-foreground">
                <Check className="mt-0.5 h-5 w-5 flex-none text-positive" aria-hidden />
                <span>{t(`included.${key}`, { count: MODULE_COUNT })}</span>
              </li>
            ))}
          </ul>
        </div>
      </PricePlanner>
      <Button asChild variant="outline" size="lg" className="mt-8 w-full sm:w-auto">
        <Link href={'#demo-form' as Route}>{t('cta')}</Link>
      </Button>
    </Section>
  );
}
