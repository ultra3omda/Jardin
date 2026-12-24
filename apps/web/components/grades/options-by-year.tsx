'use client';

import { useTranslations } from 'next-intl';

/** A class or a term: something that belongs to one school year. */
interface YearlyChoice {
  id: string;
  name: string;
  schoolYear: string;
  /** A term that no longer accepts any mark. */
  isClosed?: boolean;
}

interface OptionsByYearProps {
  items: YearlyChoice[];
  /** Closed terms stay in the list, but cannot be chosen. */
  openOnly?: boolean;
}

/**
 * Classes or terms of a list, under the name of their year as soon as there are several:
 * "CP-A" and "Trimestre 1" come back every year.
 */
export function OptionsByYear({ items, openOnly = false }: OptionsByYearProps): JSX.Element {
  const t = useTranslations('terms');
  const years = [...new Set(items.map(({ schoolYear }) => schoolYear))];
  const optionsOf = (year: string) =>
    items
      .filter(({ schoolYear }) => schoolYear === year)
      .map(({ id, name, isClosed = false }) => (
        <option key={id} value={id} disabled={openOnly && isClosed}>
          {isClosed ? t('closedOption', { name }) : name}
        </option>
      ));
  if (years.length === 1) return <>{optionsOf(years[0])}</>;
  return (
    <>
      {years.map((year) => (
        <optgroup key={year} label={year}>
          {optionsOf(year)}
        </optgroup>
      ))}
    </>
  );
}
