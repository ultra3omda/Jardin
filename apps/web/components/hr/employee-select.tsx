'use client';

import { useTranslations } from 'next-intl';
import { forwardRef, type SelectHTMLAttributes } from 'react';

import { SELECT_CLASS } from '@/components/crud/field-class';

export interface EmployeeOption {
  id: string;
  label: string;
}

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  employees: readonly EmployeeOption[];
  /** Shown apart: they no longer work here. */
  former?: readonly EmployeeOption[];
  /** The choice of the person who is signed in, worth an empty text. Left out, one must choose. */
  oneself?: string;
}

const options = (people: readonly EmployeeOption[]) =>
  people.map(({ id, label }) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));

export const EmployeeSelect = forwardRef<HTMLSelectElement, Props>(function EmployeeSelect(
  { employees, former = [], oneself, ...select },
  ref,
) {
  const t = useTranslations('hr');
  return (
    <select ref={ref} className={SELECT_CLASS} {...select}>
      <option value="" disabled={!oneself}>
        {oneself ?? t('chooseEmployee')}
      </option>
      {options(employees)}
      {former.length > 0 && <optgroup label={t('haveLeft')}>{options(former)}</optgroup>}
    </select>
  );
});
