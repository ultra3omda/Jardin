import { schoolYearOf } from '@ecole-saas/shared';

import { ImportRefusal } from './import-refusal';

export interface YearEvidence {
  /** What `--school-year` says. */
  given: string | null;
  /** The day EducaKids was read, when the export says it. */
  extractedOn: string | null;
  /** The days the payments were received. */
  paymentDays: readonly string[];
  today: string;
}

export interface ImportYear {
  schoolYear: string;
  origin: 'given' | 'export' | 'payments' | 'today';
  /** Given, but neither the export nor the calendar agrees. */
  isUnusual: boolean;
}

/**
 * The school year the classes go in. The first import had it in its code: a school
 * imported a year later started in the classes of the year before.
 */
export function importYear({ given, extractedOn, paymentDays, today }: YearEvidence): ImportYear {
  const lastPayment = [...paymentDays].sort().at(-1);
  const current = schoolYearOf(today);
  const read = schoolYearOf(extractedOn ?? lastPayment ?? today);
  if (given) {
    return { schoolYear: given, origin: 'given', isUnusual: given !== current || given !== read };
  }
  if (read !== current) {
    throw new ImportRefusal(
      `Cet export est de l'année ${read}, et l'année en cours est ${current} : indiquez l'année à remplir avec --school-year.`,
    );
  }
  const origin = extractedOn ? 'export' : lastPayment ? 'payments' : 'today';
  return { schoolYear: read, origin, isUnusual: false };
}
