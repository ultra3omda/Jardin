'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

interface Props {
  years: readonly string[];
  value: string;
  onChange: (schoolYear: string) => void;
  className?: string;
}

/** Chooses the school year a screen shows. The year on display is always one of the choices. */
export function YearSelect({ years, value, onChange, className }: Props) {
  const t = useTranslations('fields');
  const choices = years.includes(value) ? years : [value, ...years];
  return (
    <select
      aria-label={t('schoolYear')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn('h-10 rounded-md border border-input bg-background px-3 text-sm', className)}
    >
      {choices.map((year) => (
        <option key={year} value={year}>
          {year}
        </option>
      ))}
    </select>
  );
}
