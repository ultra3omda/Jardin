'use client';

import { matchesSearch } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { forwardRef, useMemo, useState } from 'react';

import { Combobox, type ComboboxFieldProps } from './combobox';
import type { ComboboxOption } from './combobox-popup';

const MAX_SHOWN = 50;

/** `value` is what is stored: an e-mail, an id… */
export type ComboOption = ComboboxOption;

interface Props extends ComboboxFieldProps {
  options: ComboOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
}

/**
 * Generic searchable single-select over a known list of options (client-side
 * filter on label + hint). Use when the full list is already loaded and small
 * enough; for large server-paged lists prefer a dedicated async picker.
 */
export const ComboPicker = forwardRef<HTMLButtonElement, Props>(function ComboPicker(
  { options, value, onChange, placeholder, emptyText, ...field },
  ref,
) {
  const t = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(
    () =>
      options
        .filter((o) => matchesSearch(`${o.label} ${o.hint ?? ''}`, search))
        .slice(0, MAX_SHOWN),
    [options, search],
  );

  return (
    <Combobox
      {...field}
      ref={ref}
      value={value}
      onChange={onChange}
      valueLabel={selected?.label ?? value}
      placeholder={placeholder ?? t('choose')}
      open={open}
      onOpenChange={setOpen}
      list={{
        search,
        onSearchChange: setSearch,
        searchLabel: t('search'),
        options: filtered,
        message: filtered.length === 0 ? (emptyText ?? t('noResult')) : undefined,
      }}
    />
  );
});
