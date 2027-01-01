'use client';

import { useTranslations } from 'next-intl';
import { forwardRef, type SelectHTMLAttributes } from 'react';

import { Select } from '@/components/ui/select';

export interface EmployeeOption {
  id: string;
  label: string;
}

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  employees: readonly EmployeeOption[];
  /** Shown apart: they no longer work here. */
  former?: readonly EmployeeOption[];
}

const options = (people: readonly EmployeeOption[]) =>
  people.map(({ id, label }) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));

export const EmployeeSelect = forwardRef<HTMLSelectElement, Props>(function EmployeeSelect(
  { employees, former = [], ...select },
  ref,
) {
  const t = useTranslations('hr');
  return (
    <Select ref={ref} {...select}>
      <option value="" disabled>
        {t('chooseEmployee')}
      </option>
      {options(employees)}
      {former.length > 0 && <optgroup label={t('haveLeft')}>{options(former)}</optgroup>}
    </Select>
  );
});
