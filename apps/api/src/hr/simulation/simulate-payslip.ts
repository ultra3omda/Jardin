import {
  computePayslip,
  daysInMonth,
  type EmployerNeed,
  fromMillimes,
  LAST_PAY_DAY,
  legalValuesAt,
  type ComputedLine,
  type PayItem,
  type PayslipEmployer,
  type PayslipInput,
  SIMULATED_PAY_CODES,
  toMillimes,
} from '@ecole-saas/shared';

import type { EmployerProfileDto } from '../legal-files/employer-profile.dto';
import type {
  PayslipSimulationDto,
  SimulatedChargeDto,
  SimulatePayslipDto,
} from './payslip-simulation.dto';

const DECIMALS = 3;
const inMillimes = (amount: number) => toMillimes(amount.toFixed(DECIMALS));

/**
 * What the pay is worked out with. A tax that the school has not answered for is left out and said
 * to be missing. Without its weekly hours, the lower of the two minimum wages is the sure one.
 */
function employerOf(profile: EmployerProfileDto): PayslipEmployer {
  return {
    weeklyHours: profile.weeklyHours === 48 ? 48 : 40,
    workAccidentRate: profile.workAccidentRate,
    owesTrainingTax: profile.owesTrainingTax === true,
    owesHousingFund: profile.owesHousingFund === true,
  };
}

/** What changes the cost for the school; the rest of its profile is only printed. */
function missingFor({ isCnssLiable }: SimulatePayslipDto, missing: EmployerNeed[]): EmployerNeed[] {
  const needed: EmployerNeed[] = [
    ...(isCnssLiable ? (['workAccidentRate'] as const) : []),
    'weeklyHours',
    'owesTrainingTax',
    'owesHousingFund',
  ];
  return missing.filter((need) => needed.includes(need));
}

const MONTH_LENGTH = 'YYYY-MM'.length;

/** `2027-01` after `2026-12`. */
function monthAfter(period: string): string {
  const [year, month] = period.split('-').map(Number) as [number, number];
  // Months are counted from zero there: the number of this one is the next one.
  return new Date(Date.UTC(year, month)).toISOString().slice(0, MONTH_LENGTH);
}

/** The day the school pays on, or the last one of a shorter month. */
function paymentDayOf(
  { period, isPaidNextMonth }: SimulatePayslipDto,
  payDay: number | null,
): string {
  const month = isPaidNextMonth ? monthAfter(period) : period;
  const day = Math.min(payDay ?? LAST_PAY_DAY, daysInMonth(month));
  return `${month}-${String(day).padStart(2, '0')}`;
}

function itemsOf({ allowances, exceptionalPay, exemptPay }: SimulatePayslipDto): PayItem[] {
  const counted = { kind: 'EARNING', isContributory: true, isTaxable: true } as const;
  const items: [number | undefined, Omit<PayItem, 'amount'>][] = [
    [allowances, { code: SIMULATED_PAY_CODES.allowances, ...counted, isExceptional: false }],
    [exceptionalPay, { code: SIMULATED_PAY_CODES.exceptionalPay, ...counted, isExceptional: true }],
    [
      exemptPay,
      {
        code: SIMULATED_PAY_CODES.exemptPay,
        kind: 'EARNING',
        isContributory: false,
        isTaxable: false,
        isExceptional: false,
      },
    ],
  ];
  return items.flatMap(([amount, item]) =>
    amount ? [{ ...item, amount: inMillimes(amount) }] : [],
  );
}

function inputOf(asked: SimulatePayslipDto, profile: EmployerProfileDto): PayslipInput {
  const { period, monthlySalary, isHeadOfFamily, taxRegime, isCnssLiable } = asked;
  return {
    period,
    paymentDay: paymentDayOf(asked, profile.payDay),
    employer: employerOf(profile),
    employee: {
      isHeadOfFamily,
      dependentChildren: asked.dependentChildren ?? 0,
      studentChildren: asked.studentChildren ?? 0,
      disabledChildren: asked.disabledChildren ?? 0,
      taxRegime,
      isCnssLiable,
    },
    segments: [{ coveredDays: daysInMonth(period), monthlySalary: inMillimes(monthlySalary) }],
    items: itemsOf(asked),
  };
}

const written = ({ code, base, rate, amount }: ComputedLine): SimulatedChargeDto => ({
  code,
  base: fromMillimes(base),
  rate,
  amount: fromMillimes(amount),
});

/** A whole month at one salary, worked out by the engine for what the school has said of itself. */
export function simulatePayslip(
  asked: SimulatePayslipDto,
  profile: EmployerProfileDto,
): PayslipSimulationDto {
  const input = inputOf(asked, profile);
  const { period, paymentDay } = input;
  const pay = computePayslip(input, legalValuesAt({ period, paymentDay }));
  const charges = pay.employerLines.reduce((sum, { amount }) => sum + amount, 0);
  return {
    rulesVersion: pay.rulesVersion,
    period,
    paymentDay,
    lines: pay.lines.map((line) => ({ ...written(line), kind: line.kind })),
    gross: fromMillimes(pay.gross),
    deductions: fromMillimes(pay.gross - pay.net),
    net: fromMillimes(pay.net),
    employerLines: pay.employerLines.map(written),
    employerCost: fromMillimes(pay.gross + charges),
    warnings: pay.warnings,
    missing: missingFor(asked, profile.missing),
  };
}
