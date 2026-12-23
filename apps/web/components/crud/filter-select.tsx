'use client';

import { useId } from 'react';

export interface FilterSelectProps<T extends string> {
  /** What is chosen: "Statut". */
  label: string;
  /** Empty when nothing is left out. */
  value: T | '';
  /** The choice that leaves nothing out: "Tous les statuts". */
  all: string;
  options: Record<T, string>;
  onChange: (value: T | '') => void;
}

/** Keeps one kind of what is in a list. */
export function FilterSelect<T extends string>({
  label,
  value,
  all,
  options,
  onChange,
}: FilterSelectProps<T>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T | '')}
        className="h-10 rounded-md border bg-white px-3 text-sm"
      >
        <option value="">{all}</option>
        {Object.entries<string>(options).map(([option, name]) => (
          <option key={option} value={option}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
