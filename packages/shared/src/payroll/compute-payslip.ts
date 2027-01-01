import { baseSalaryLines, coveredDaysOf, daysInMonth } from './base-salary';
import { checkInput } from './check-input';
import { contributionsOn, employeeRates, employerRates } from './contributions';
import type { DatedRules, LegalValues } from './legal';
import { sumOf } from './millimes';
import type { Millimes } from './millimes';
import { PAYSLIP_LINE_CODES } from './types';
import type {
  ComputedLine,
  PayItem,
  PayslipInput,
  PayslipLine,
  PayslipResult,
  PayslipWarning,
} from './types';
import { withholdingOn } from './withholding';
import type { Withholding } from './withholding';

/** A line of pay, with what it counts for. */
type Earning = ComputedLine & Pick<PayItem, 'isContributory' | 'isTaxable' | 'isExceptional'>;

const amountsOf = (lines: readonly ComputedLine[]): Millimes =>
  sumOf(lines.map(({ amount }) => amount));

const asLine = (
  { code, base, rate, amount }: ComputedLine,
  kind: PayItem['kind'],
): PayslipLine => ({
  code,
  kind,
  base,
  rate,
  amount,
});

const itemLine = ({ code, amount }: PayItem): ComputedLine => ({
  code,
  base: amount,
  rate: null,
  amount,
});

/** The base salary, then what is added to it. */
function earningsOf({ segments, period, items }: PayslipInput): Earning[] {
  const salary = { isContributory: true, isTaxable: true, isExceptional: false };
  return [
    ...baseSalaryLines(segments, period).map((line) => ({ ...line, ...salary })),
    ...items
      .filter(({ kind }) => kind === 'EARNING')
      .map((item) => ({ ...item, ...itemLine(item) })),
  ];
}

/** 15 % of all that is taxable, without a scale, a deduction or a solidarity contribution. */
function flatWithholding(earnings: readonly Earning[], rules: DatedRules): ComputedLine[] {
  const taxable = amountsOf(earnings.filter(({ isTaxable }) => isTaxable));
  const rate = rules.occasionalWorkWithholding.value;
  return contributionsOn(taxable, [{ code: PAYSLIP_LINE_CODES.occasionalWorkWithholding, rate }]);
}

/** What the scale takes, on the pay less the contributions that each part of it bore. */
function scaleWithholding(
  { employee }: PayslipInput,
  earnings: readonly Earning[],
  contributions: Millimes,
  rules: DatedRules,
): Withholding {
  const taxable = earnings.filter(({ isTaxable }) => isTaxable);
  const usualBase = amountsOf(
    earnings.filter(({ isContributory, isExceptional }) => isContributory && !isExceptional),
  );
  const usualContributions = employee.isCnssLiable
    ? amountsOf(contributionsOn(usualBase, employeeRates(rules)))
    : 0;
  return withholdingOn(
    {
      usual: {
        taxable: amountsOf(taxable.filter(({ isExceptional }) => !isExceptional)),
        contributions: usualContributions,
      },
      exceptional: {
        taxable: amountsOf(taxable.filter(({ isExceptional }) => isExceptional)),
        contributions: contributions - usualContributions,
      },
      family: employee,
    },
    rules,
  );
}

/** Contributions on the contributory pay, then the two taxes on the whole payroll. */
function employerLinesOf(
  { employer }: PayslipInput,
  contributoryBase: Millimes,
  gross: Millimes,
  rules: DatedRules,
): ComputedLine[] {
  const { trainingTax, housingFund } = PAYSLIP_LINE_CODES;
  return [
    ...contributionsOn(contributoryBase, employerRates(rules, employer.workAccidentRate)),
    ...contributionsOn(gross, [
      ...(employer.owesTrainingTax ? [{ code: trainingTax, rate: rules.trainingTax.value }] : []),
      ...(employer.owesHousingFund ? [{ code: housingFund, rate: rules.housingFund.value }] : []),
    ]),
  ];
}

/**
 * Warnings, which block nothing. The minimum wage is judged on all the usual pay of a whole
 * month, against what somebody paid the minimum wage receives in all, or on the hourly rate. It
 * is that of a full-time employee: the hours of a contract are not known here.
 */
function warningsOf(
  { segments, period, employer }: PayslipInput,
  earnings: readonly Earning[],
  rules: DatedRules,
): PayslipWarning[] {
  const coveredDays = coveredDaysOf(segments);
  const isPartial = coveredDays !== null && coveredDays < daysInMonth(period);
  const isWholeMonth = coveredDays !== null && !isPartial;
  const usualPay = amountsOf(earnings.filter(({ isExceptional }) => !isExceptional));
  const minimumPay = sumOf([
    rules.minimumMonthlyWage.value[employer.weeklyHours],
    rules.minimumWageTransport.value,
    rules.minimumWageAttendance.value,
  ]);
  const minimumRate = rules.minimumHourlyWage.value[employer.weeklyHours];
  const isUnderMinimum =
    (isWholeMonth && usualPay < minimumPay) ||
    segments.some((segment) => 'hourlyRate' in segment && segment.hourlyRate < minimumRate);
  return [
    ...(isPartial ? (['PARTIAL_MONTH'] as const) : []),
    ...(isUnderMinimum ? (['UNDER_MINIMUM_WAGE'] as const) : []),
  ];
}

/**
 * The payslip of a month, worked out from what it is given and nothing else: neither the clock
 * nor the database is read. Every amount is rounded to the millime when it becomes a line, and
 * every total is a sum of lines.
 */
export function computePayslip(input: PayslipInput, legal: LegalValues): PayslipResult {
  checkInput(input, legal);
  const { rules, rulesVersion } = legal;
  const { employee, employer, items } = input;

  const earnings = earningsOf(input);
  const gross = amountsOf(earnings);
  const contributoryBase = employee.isCnssLiable
    ? amountsOf(earnings.filter(({ isContributory }) => isContributory))
    : 0;
  const contributions = contributionsOn(contributoryBase, employeeRates(rules));
  const { taxableYear, lines: withheld } =
    employee.taxRegime === 'FLAT_15'
      ? { taxableYear: null, lines: flatWithholding(earnings, rules) }
      : scaleWithholding(input, earnings, amountsOf(contributions), rules);

  const advances = items.filter(({ kind }) => kind === 'DEDUCTION').map(itemLine);
  const deductions = [...contributions, ...withheld, ...advances];
  const isRateMissing = employee.isCnssLiable && employer.workAccidentRate === null;
  return {
    rulesVersion,
    gross,
    contributoryBase,
    taxableYear,
    net: gross - amountsOf(deductions),
    lines: [
      ...earnings.map((line) => asLine(line, 'EARNING')),
      ...deductions.map((line) => asLine(line, 'DEDUCTION')),
    ],
    employerLines: employerLinesOf(input, contributoryBase, gross, rules),
    warnings: warningsOf(input, earnings, rules),
    missing: isRateMissing ? ['workAccidentRate'] : [],
  };
}
