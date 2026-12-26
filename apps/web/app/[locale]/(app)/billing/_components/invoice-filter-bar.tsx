'use client';

import { useTranslations } from 'next-intl';

import { FilterSelect } from '@/components/crud/filter-select';
import { PeriodFilter } from '@/components/crud/period-filter';
import { ClassOptions } from '@/components/students/class-options';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { InvoiceFilters } from '@/lib/api/billing';
import { useClasses } from '@/lib/api/classes';
import { INVOICE_FILTERS, type InvoiceFilter } from '@/lib/billing/invoice-filters';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** The longest text the API searches for. */
const LONGEST_SEARCH = 100;

interface Props {
  typed: string;
  onType: (text: string) => void;
  filters: InvoiceFilters;
  onChange: (change: InvoiceFilters) => void;
  /** Shows every invoice again; left out when none is hidden. */
  onClear?: () => void;
}

/**
 * What narrows the invoices, on one line: the search, the state, the class, then the period of
 * the due dates in a single field. It stays in place while the list answers.
 */
export function InvoiceFilterBar({ typed, onType, filters, onChange, onClear }: Props) {
  const t = useSchoolTexts('invoices');
  const tFields = useTranslations('fields');
  const tFilter = useTranslations('invoices.filter');
  const states = Object.fromEntries(
    INVOICE_FILTERS.map((state) => [state, tFilter(state)]),
  ) as Record<InvoiceFilter, string>;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Input
        type="search"
        aria-label={t('search')}
        placeholder={t('search')}
        maxLength={LONGEST_SEARCH}
        value={typed}
        onChange={(event) => onType(event.target.value)}
        // Takes the room the other filters leave on the line, so that the four hold on one.
        className="basis-full sm:max-w-80 sm:flex-1 sm:basis-44"
      />
      <FilterSelect
        label={tFields('status')}
        all={tFields('allStatuses')}
        value={filters.status ?? ''}
        options={states}
        onChange={(status) => onChange({ status })}
      />
      <ClassFilter value={filters.classId} onChange={(classId) => onChange({ classId })} />
      <PeriodFilter
        label={t('dueDate')}
        from={{ label: t('dueFrom'), value: filters.from, onChange: (from) => onChange({ from }) }}
        to={{ label: t('dueTo'), value: filters.to, onChange: (to) => onChange({ to }) }}
      />
      {onClear && (
        <Button type="button" variant="ghost" onClick={onClear}>
          {t('clearFilters')}
        </Button>
      )}
    </div>
  );
}

interface FilterProps {
  value?: string;
  onChange: (value: string) => void;
}

function ClassFilter({ value = '', onChange }: FilterProps) {
  const t = useSchoolTexts('invoices');
  const tFields = useSchoolTexts('fields');
  const { data: classes = [] } = useClasses();
  return (
    <Select
      aria-label={tFields('class')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      // As wide as its longest choice, beside the other filters.
      className="w-auto"
      boxClassName="w-fit max-w-full"
    >
      <option value="">{t('allClasses')}</option>
      <ClassOptions classes={classes} />
    </Select>
  );
}
