'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { PriceCalculator } from './price-calculator';
import { priceFor, TIERS } from './tiers';

/** The school of the answer about the price, among the questions of this page. */
const EXAMPLE = 120;

interface Props {
  /** What every plan includes, said beside the price of the school. */
  children: ReactNode;
}

/** The price of the visitor's own school, then the three plans, with theirs marked. */
export function PricePlanner({ children }: Props) {
  const t = useTranslations('landing.pricing');
  const [students, setStudents] = useState(EXAMPLE);
  const theirs = priceFor(students).tier.key;

  return (
    <>
      <div className="mt-10 grid items-center gap-10 lg:grid-cols-[3fr_2fr] lg:gap-16">
        <PriceCalculator students={students} onChange={setStudents} />
        {children}
      </div>

      <h3 className="mt-14 text-lg font-semibold text-foreground">{t('plans')}</h3>
      <ul className="mt-6 grid gap-5 md:grid-cols-3">
        {/* What a search engine is told about a plan is what its card says, and no more. */}
        {TIERS.map(({ key }) => {
          const isTheirs = key === theirs;
          return (
            <li
              key={key}
              className={cn(
                'relative rounded-2xl border-2 bg-card p-6',
                isTheirs ? 'border-primary' : 'border-hairline',
              )}
            >
              {isTheirs && (
                <span className="absolute -top-3.5 start-5 rounded-full bg-primary px-3 py-1 text-sm font-semibold leading-5 text-primary-foreground">
                  {t('yours')}
                </span>
              )}
              <div>
                <h4 className="text-xl font-semibold text-foreground">{t(`tiers.${key}.name`)}</h4>
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-5xl font-semibold tracking-tight text-foreground">
                    {t(`tiers.${key}.price`)}
                  </span>
                  <span className="text-muted-foreground">{t(`tiers.${key}.unit`)}</span>
                </p>
                <p className="mt-2 font-medium text-foreground">{t(`tiers.${key}.annualNote`)}</p>
                <p className="mt-1 text-muted-foreground">{t(`tiers.${key}.limit`)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
