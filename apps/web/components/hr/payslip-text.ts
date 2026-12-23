import { formatDateTimeIn } from '@ecole-saas/shared';

const MONTH_AND_YEAR = { month: 'long', year: 'numeric' } as const;

/** `2026-11` in words: `novembre 2026`. */
export function monthText(period: string): string {
  return formatDateTimeIn('UTC', new Date(`${period}-01T00:00:00Z`), 'fr', MONTH_AND_YEAR);
}

/** The same at the start of a line. */
export function monthTitle(period: string): string {
  const text = monthText(period);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Also at the bottom of the printed payslip. */
export const LEGAL_NOTICE =
  'Ce document ne remplace pas la déclaration légale : les cotisations CNSS et l’impôt sur le revenu n’y sont pas calculés.';
