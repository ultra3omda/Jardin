'use client';

import type { ReactNode } from 'react';

import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { FeeBadge, FeeCell } from './fee-table';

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
    <FeeCell>
      <p className="font-medium">{name}</p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
      {state && <FeeBadge tone="over">{state}</FeeBadge>}
    </FeeCell>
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
    <FeeCell>
      <p>{what}</p>
      <p className="text-xs text-muted-foreground">
        <YearInText year={schoolYear} />
      </p>
    </FeeCell>
  );
}

/**
 * A school year among other words, never cut at its dash. After an Arabic word, be it the name
 * of the fee, a browser would show 2026-2027 as 2027-2026.
 */
export const YearInText = ({ year }: { year: string }) => (
  <bdi className="whitespace-nowrap">{year}</bdi>
);
