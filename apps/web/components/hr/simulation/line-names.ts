import { PAYSLIP_LINE_CODES, SIMULATED_PAY_CODES } from '@ecole-saas/shared';

const KNOWN = [...Object.values(PAYSLIP_LINE_CODES), ...Object.values(SIMULATED_PAY_CODES)];
export type LineCode = (typeof KNOWN)[number];

/** A line that is newer than this page shows its code. */
export const isKnownLine = (code: string): code is LineCode =>
  (KNOWN as readonly string[]).includes(code);

/** What a base is when it is no amount of the month: see `withholdingOn` in the engine. */
const TAXABLE_INCOME: Partial<Record<string, 'year' | 'added'>> = {
  [PAYSLIP_LINE_CODES.incomeTax]: 'year',
  [PAYSLIP_LINE_CODES.solidarity]: 'year',
  [PAYSLIP_LINE_CODES.incomeTaxOnExceptional]: 'added',
  [PAYSLIP_LINE_CODES.solidarityOnExceptional]: 'added',
};
/** The income of a whole year, what the month adds to it, or an amount of the month. */
export const baseOf = (code: string): 'year' | 'added' | 'month' => TAXABLE_INCOME[code] ?? 'month';
