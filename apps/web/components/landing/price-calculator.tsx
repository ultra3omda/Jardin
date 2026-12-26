'use client';

import { intlLocaleOf } from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import type { Locale } from '@/i18n';

import { priceFor } from './tiers';

/** The sizes of school that the slider goes through. */
const SMALLEST = 10;
const LARGEST = 600;
const STEP = 10;
/** The school of the answer about the price, among the questions of this page. */
const EXAMPLE = 120;

/**
 * These part the thousands with a dot, and a dinar has a thousand millimes: « 5.880 » could be
 * read as five dinars. They write 5880, as the questions of the page do.
 */
const DOT_IN_THOUSANDS: readonly Locale[] = ['ar', 'es'];

/** A school moves the slider to its size and reads its own price. */
export function PriceCalculator() {
  const t = useTranslations('landing.pricing');
  const locale = useLocale() as Locale;
  const figures = new Intl.NumberFormat(intlLocaleOf(locale), {
    useGrouping: !DOT_IN_THOUSANDS.includes(locale),
  });
  const [students, setStudents] = useState(EXAMPLE);
  const sliderId = useId();
  const { tier, month, year, saving } = priceFor(students);
  const count = t('calculator.count', { count: students });

  return (
    <div className="rounded-2xl border border-hairline bg-card p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <label htmlFor={sliderId} className="text-lg font-semibold text-foreground">
          {t('calculator.label')}
        </label>
        <span className="text-lg font-semibold text-primary">{count}</span>
      </div>
      <input
        id={sliderId}
        type="range"
        min={SMALLEST}
        max={LARGEST}
        step={STEP}
        value={students}
        aria-valuetext={count}
        onChange={(event) => setStudents(event.target.valueAsNumber)}
        className="mt-3 h-11 w-full cursor-pointer accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <output htmlFor={sliderId} className="mt-4 block">
        <span className="block text-sm font-medium text-muted-foreground">
          {t('calculator.plan', { name: t(`tiers.${tier.key}.name`) })}
        </span>
        <span className="mt-1 block text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {t('calculator.month', { amount: figures.format(month) })}
        </span>
        <span className="mt-3 block text-lg text-foreground">
          {t('calculator.year', { amount: figures.format(year) })}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {t('calculator.saving', { amount: figures.format(saving) })}
        </span>
      </output>
    </div>
  );
}
