'use client';

import type { ReactNode } from 'react';

import { DataCell } from '@/components/crud/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

interface NameProps {
  name: string;
  /** Tells it from another of the same name. */
  detail?: ReactNode;
  /** Only what is out of the ordinary. */
  state?: string | false;
}

/** Who or what a line is about. */
export function NameCell({ name, detail, state }: NameProps) {
  return (
    <DataCell>
      <p className="font-medium text-foreground">{name}</p>
      {detail && <p className="text-muted-foreground">{detail}</p>}
      {state && (
        <StatusChip role="neutral" className="mt-1">
          {state}
        </StatusChip>
      )}
    </DataCell>
  );
}

interface PupilProps {
  studentName: string;
  /** No longer at the school. */
  studentLeft: boolean;
  className: string | null;
}

/** Who owes something, and the class where they are now. */
export function PupilCell({ studentName, studentLeft, className }: PupilProps) {
  const t = useSchoolTexts('fees');
  return <NameCell name={studentName} detail={className} state={studentLeft && t('owed.gone')} />;
}

/** What it is owed for, and the school year: the same fee comes back every year. */
export function OwedForCell({ what, schoolYear }: { what: string; schoolYear: string }) {
  return (
    <DataCell>
      <p>{what}</p>
      <p className="text-muted-foreground">
        <YearInText year={schoolYear} />
      </p>
    </DataCell>
  );
}

/**
 * A school year among other words, never cut at its dash. After an Arabic word, be it the name
 * of the fee, a browser would show 2026-2027 as 2027-2026.
 */
export const YearInText = ({ year }: { year: string }) => (
  <bdi className="whitespace-nowrap">{year}</bdi>
);

interface ActionsProps {
  /** Long names go one under the other when the screen has no room for them side by side. */
  areLong?: boolean;
  children: ReactNode;
}

/** The buttons of a line. */
export const FeeActions = ({ areLong, children }: ActionsProps) => (
  <div className={cn('flex justify-end gap-2', areLong && 'flex-wrap xl:flex-nowrap')}>
    {children}
  </div>
);
