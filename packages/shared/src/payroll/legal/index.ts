import { LAW_OF_2025 } from './2025-01-01';
import { LAW_OF_2026 } from './2026-01-01';
import { LAW_OF_2027 } from './2027-01-01';
import { LAW_OF_2028 } from './2028-01-01';
import { NoLegalValueError } from './dated';
import type { DatedRules, LegalFile, LegalRules, LegalValue, LegalValues } from './dated';

export * from './dated';

/** Raised with any change of a value, and kept on the payslip that it computed. */
export const RULES_VERSION = '2027.1';

/** No minimum wage was established for an earlier month. */
export const EARLIEST_PERIOD = '2026-01';

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** From the oldest to the latest: a value holds until a later file replaces it. */
const FILES: readonly LegalFile[] = [LAW_OF_2025, LAW_OF_2026, LAW_OF_2027, LAW_OF_2028];

/** Every value of every file, for the table that the accountant signs. */
export const ALL_LEGAL_VALUES: readonly LegalValue<unknown>[] = FILES.flatMap((file) =>
  Object.values(file),
);

interface PayDates {
  /** The month of the pay, `YYYY-MM`. */
  period: string;
  /** The day on which it is paid, `YYYY-MM-DD`. */
  paymentDay: string;
}

function assertReadable({ period, paymentDay }: PayDates): void {
  if (!PERIOD.test(period)) throw new RangeError(`Expected a YYYY-MM month, got "${period}"`);
  const day = new Date(`${paymentDay}T00:00:00Z`);
  // `2026-02-30` is read as 2 March: it is refused because it does not come back the same.
  const isADay = DAY.test(paymentDay) && day.toJSON()?.startsWith(paymentDay);
  if (!isADay) throw new RangeError(`Expected a YYYY-MM-DD day, got "${paymentDay}"`);
}

/** The value of a rule for a pay: the latest one in force under its own criterion. */
function inForce<Rule extends keyof LegalRules>(rule: Rule, dates: PayDates): DatedRules[Rule] {
  for (const file of [...FILES].reverse()) {
    const dated: LegalFile[Rule] = file[rule];
    if (!dated) continue;
    const day = dated.criterion === 'PERIOD' ? `${dates.period}-01` : dates.paymentDay;
    if (dated.from <= day) return dated;
  }
  throw new NoLegalValueError(`${rule} for ${dates.period}, paid on ${dates.paymentDay}`);
}

/** What the law says of a month paid on a given day. */
export function legalValuesAt({ period, paymentDay }: PayDates): LegalValues {
  const dates = { period, paymentDay };
  assertReadable(dates);
  if (period < EARLIEST_PERIOD) throw new NoLegalValueError(`before ${EARLIEST_PERIOD}`);
  const rules: DatedRules = {
    incomeTaxScale: inForce('incomeTaxScale', dates),
    professionalExpenses: inForce('professionalExpenses', dates),
    headOfFamilyDeduction: inForce('headOfFamilyDeduction', dates),
    childDeduction: inForce('childDeduction', dates),
    studentChildDeduction: inForce('studentChildDeduction', dates),
    disabledChildDeduction: inForce('disabledChildDeduction', dates),
    paysPerYear: inForce('paysPerYear', dates),
    occasionalWorkWithholding: inForce('occasionalWorkWithholding', dates),
    solidarity: inForce('solidarity', dates),
    cnssEmployee: inForce('cnssEmployee', dates),
    cnssEmployer: inForce('cnssEmployer', dates),
    jobLossFundEmployee: inForce('jobLossFundEmployee', dates),
    jobLossFundEmployer: inForce('jobLossFundEmployer', dates),
    trainingTax: inForce('trainingTax', dates),
    housingFund: inForce('housingFund', dates),
    monthlyHours: inForce('monthlyHours', dates),
    minimumMonthlyWage: inForce('minimumMonthlyWage', dates),
    minimumHourlyWage: inForce('minimumHourlyWage', dates),
    minimumWageTransport: inForce('minimumWageTransport', dates),
    minimumWageAttendance: inForce('minimumWageAttendance', dates),
  };
  return { rulesVersion: RULES_VERSION, ...dates, rules };
}
