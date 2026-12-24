'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { ClassOptions } from '@/components/students/class-options';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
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

/** What narrows the invoices. It stays in place while the list answers. */
export function InvoiceFilterBar({ typed, onType, filters, onChange, onClear }: Props) {
  const t = useSchoolTexts('invoices');
  const tFields = useTranslations('fields');
  const tFilter = useTranslations('invoices.filter');
  const states = Object.fromEntries(
    INVOICE_FILTERS.map((state) => [state, tFilter(state)]),
  ) as Record<InvoiceFilter, string>;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <Input
        type="search"
        aria-label={t('search')}
        placeholder={t('search')}
        maxLength={LONGEST_SEARCH}
        value={typed}
        onChange={(event) => onType(event.target.value)}
        className="sm:w-80"
      />
      <FilterSelect
        label={tFields('status')}
        all={tFields('allStatuses')}
        value={filters.status ?? ''}
        options={states}
        onChange={(status) => onChange({ status })}
      />
      <ClassFilter value={filters.classId} onChange={(classId) => onChange({ classId })} />
      <DayFilter
        label={t('dueFrom')}
        value={filters.from}
        onChange={(from) => onChange({ from })}
      />
      <DayFilter label={t('dueTo')} value={filters.to} onChange={(to) => onChange({ to })} />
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
    <select
      aria-label={tFields('class')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${SELECT_CLASS} w-auto`}
    >
      <option value="">{t('allClasses')}</option>
      <ClassOptions classes={classes} />
    </select>
  );
}

function DayFilter({ label, value = '', onChange }: FilterProps & { label: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
      </label>
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-auto"
      />
    </div>
  );
}
