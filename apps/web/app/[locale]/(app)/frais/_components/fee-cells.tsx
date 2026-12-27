'use client';

import type { ReactNode } from 'react';

import { DataCell } from '@/components/crud/data-table';
import { UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface NameProps {
  name: string;
  /** Tells it from another of the same name. */
  detail?: ReactNode;
  /** Only what is out of the ordinary. */
  state?: string | false;
  /** On a phone, what the columns left out would have said. */
  under?: ReactNode;
}

/** Who or what a line is about. */
export function NameCell({ name, detail, state, under }: NameProps) {
  return (
    <DataCell>
      <p className="font-medium text-foreground">{name}</p>
      {detail && <p className="text-muted-foreground">{detail}</p>}
      {under && <UnderName>{under}</UnderName>}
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
  under?: ReactNode;
}

/** Who owes something, and the class where they are now. */
export function PupilCell({ studentName, studentLeft, className, under }: PupilProps) {
  const t = useSchoolTexts('fees');
  return (
    <NameCell
      name={studentName}
      detail={className}
      state={studentLeft && t('owed.gone')}
      under={under}
    />
  );
}

/** What it is owed for, and the school year: the same fee comes back every year.
 * A phone reads it under the name. */
export function OwedForCell({ what, schoolYear }: { what: string; schoolYear: string }) {
  return (
    <DataCell className={WIDE_ONLY}>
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
