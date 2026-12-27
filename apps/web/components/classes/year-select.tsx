'use client';

import { useTranslations } from 'next-intl';

import { Select } from '@/components/ui/select';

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
    <Select
      aria-label={t('schoolYear')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      boxClassName="w-auto"
      className={className}
    >
      {choices.map((year) => (
        <option key={year} value={year}>
          {year}
        </option>
      ))}
    </Select>
  );
}
