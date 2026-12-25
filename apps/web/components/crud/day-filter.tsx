'use client';

import { useId } from 'react';

import { Input } from '@/components/ui/input';

interface Props {
  /** « Échéance à partir du ». */
  label: string;
  /** `YYYY-MM-DD`; empty when no day limits the list. */
  value?: string;
  onChange: (day: string) => void;
}

/** One end of the period a list is narrowed to. */
export function DayFilter({ label, value = '', onChange }: Props) {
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
