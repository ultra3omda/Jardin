'use client';

import { ArrowRight } from 'lucide-react';

import { cn } from '@/lib/utils';

interface End {
  /** Its whole name, for those who do not see where it stands: « Échéance à partir du ». */
  label: string;
  /** `YYYY-MM-DD`; empty when no day limits the list on this side. */
  value?: string;
  onChange: (day: string) => void;
}

interface Props {
  /** What the period is of, written in the field before its two days: « Échéance ». */
  label: string;
  from: End;
  to: End;
  className?: string;
}

/**
 * The look of a day inside the field: the field around it draws the outline and the ring. On a
 * phone the two days share the line under their name; beyond, each is as wide as a date.
 */
const DAY =
  'h-9 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-base tabular-nums text-foreground focus-visible:outline-none sm:w-[7.75rem] sm:flex-none sm:text-sm';

/**
 * The period a list is narrowed to, in one field: its first day, an arrow, its last day
 * (design-system/klasso/pages/facturation-paiements.md). Each day keeps its own name and its own
 * answer: one may be given without the other.
 */
export function PeriodFilter({ label, from, to, className }: Props) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'flex min-h-11 w-full flex-wrap items-center gap-x-1 rounded-md border border-control bg-card pe-2 ps-3 pt-1.5 ring-offset-background focus-within:border-primary focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:border-control-strong sm:w-auto sm:flex-nowrap sm:pt-0',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="basis-full whitespace-nowrap text-sm text-muted-foreground sm:basis-auto"
      >
        {label}
      </span>
      <Day {...from} />
      <ArrowRight
        className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180"
        aria-hidden="true"
      />
      <Day {...to} />
    </div>
  );
}

function Day({ label, value = '', onChange }: End) {
  return (
    <input
      type="date"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={DAY}
    />
  );
}
