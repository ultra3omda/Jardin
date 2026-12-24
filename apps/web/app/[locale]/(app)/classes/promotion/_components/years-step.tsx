'use client';

import { useTranslations } from 'next-intl';

import { FormField } from '@/components/crud/form-page';
import type { PromotionInput } from '@/lib/api/class-promotion';

import { StepCard } from './step-card';
import { SELECT } from './targets';

interface Props {
  choice: PromotionInput;
  /** Every year pupils can be in, in order. */
  years: readonly string[];
  takesFocus: boolean;
  onChange: (years: Pick<PromotionInput, 'fromYear' | 'toYear'>) => void;
  onNext: () => void;
}

export function YearsStep({ choice, years, takesFocus, onChange, onNext }: Props) {
  const t = useTranslations('promotion');
  const tCommon = useTranslations('common');
  const { fromYear, toYear } = choice;
  const later = (year: string) => years.filter((other) => other > year);
  const departures = years.filter((year) => later(year).length > 0);

  return (
    <StepCard
      title={t('yearsTitle')}
      takesFocus={takesFocus}
      next={{ label: tCommon('continue'), onClick: onNext }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('fromYear')}>
          <select
            className={SELECT}
            value={fromYear}
            onChange={({ target: { value } }) =>
              onChange({ fromYear: value, toYear: later(value)[0]! })
            }
          >
            <YearOptions years={departures} />
          </select>
        </FormField>
        <FormField label={t('toYear')}>
          <select
            className={SELECT}
            value={toYear}
            onChange={(event) => onChange({ fromYear, toYear: event.target.value })}
          >
            <YearOptions years={later(fromYear)} />
          </select>
        </FormField>
      </div>
    </StepCard>
  );
}

function YearOptions({ years }: { years: readonly string[] }) {
  return (
    <>
      {years.map((year) => (
        <option key={year} value={year}>
          {year}
        </option>
      ))}
    </>
  );
}
