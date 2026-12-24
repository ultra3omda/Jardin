'use client';

import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { FeeBadge, FeeCell } from './fee-table';

interface PupilProps {
  studentName: string;
  /** No longer at the school. */
  studentLeft: boolean;
  className: string | null;
}

/** Who owes something, and the class where they are now. */
export function PupilCell({ studentName, studentLeft, className }: PupilProps) {
  const t = useSchoolTexts('fees');
  return (
    <FeeCell>
      <p className="font-medium">{studentName}</p>
      {className && <p className="text-xs text-muted-foreground">{className}</p>}
      {studentLeft && <FeeBadge tone="over">{t('owed.gone')}</FeeBadge>}
    </FeeCell>
  );
}

/** What it is owed for, and the school year: the same fee comes back every year. */
export function OwedForCell({ what, schoolYear }: { what: string; schoolYear: string }) {
  return (
    <FeeCell>
      <p>{what}</p>
      <p className="text-xs text-muted-foreground">{schoolYear}</p>
    </FeeCell>
  );
}

/**
 * A school year among other words. After an Arabic one, be it the name of the fee, a browser
 * would show 2026-2027 as 2027-2026.
 */
export const YearInText = ({ year }: { year: string }) => <bdi>{year}</bdi>;
