import { coveredDaysOf, daysInMonth } from './base-salary';
import type { LegalValues } from './legal';
import { PAYSLIP_LINE_CODES } from './types';
import type { PayItem, PayslipInput } from './types';

/** What was given cannot make a payslip: a mistake of the caller, not of a person. */
export class PayslipInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PayslipInputError';
  }
}

const OWN_CODES: readonly string[] = Object.values(PAYSLIP_LINE_CODES);

function assertCount(what: string, count: number): void {
  if (Number.isSafeInteger(count) && count >= 0) return;
  throw new PayslipInputError(`Expected a whole, positive ${what}, got ${count}`);
}

function checkItem({ code, kind, amount, isContributory, isTaxable }: PayItem): void {
  assertCount(`amount of ${code}`, amount);
  if (OWN_CODES.includes(code)) {
    throw new PayslipInputError(`${code} is a line that the engine computes`);
  }
  // Taken off the net only, it would leave contributions and tax on money that was not paid.
  if (kind === 'DEDUCTION' && (isContributory || isTaxable)) {
    throw new PayslipInputError(`${code}: a deduction that lowers the bases is not computed yet`);
  }
}

export function checkInput(input: PayslipInput, legal: LegalValues): void {
  const { period, paymentDay, employer, employee, segments, items } = input;
  if (legal.period !== period || legal.paymentDay !== paymentDay) {
    throw new PayslipInputError(`Not the legal values of ${period}, paid on ${paymentDay}`);
  }
  assertCount('work accident rate', employer.workAccidentRate ?? 0);
  assertCount('number of dependent children', employee.dependentChildren);
  assertCount('number of student children', employee.studentChildren);
  assertCount('number of disabled children', employee.disabledChildren);
  for (const segment of segments) {
    for (const [name, count] of Object.entries(segment)) assertCount(name, count);
  }
  const monthDays = daysInMonth(period);
  if ((coveredDaysOf(segments) ?? 0) > monthDays) {
    throw new PayslipInputError(`${period} has ${monthDays} days`);
  }
  items.forEach(checkItem);
}
