import type { WeeklyHours } from './legal';
import type { BasisPoints, Millimes } from './millimes';

/** The lines that the engine writes itself. Their names are codes: the words belong to the readers. */
export const PAYSLIP_LINE_CODES = {
  baseSalary: 'BASE_SALARY',
  hourlyPay: 'HOURLY_PAY',
  cnssEmployee: 'CNSS_EMPLOYEE',
  jobLossFundEmployee: 'JOB_LOSS_FUND_EMPLOYEE',
  incomeTax: 'INCOME_TAX',
  incomeTaxOnExceptional: 'INCOME_TAX_ON_EXCEPTIONAL',
  solidarity: 'SOLIDARITY',
  solidarityOnExceptional: 'SOLIDARITY_ON_EXCEPTIONAL',
  occasionalWorkWithholding: 'OCCASIONAL_WORK_WITHHOLDING',
  cnssEmployer: 'CNSS_EMPLOYER',
  jobLossFundEmployer: 'JOB_LOSS_FUND_EMPLOYER',
  workAccident: 'WORK_ACCIDENT',
  trainingTax: 'TRAINING_TAX',
  housingFund: 'HOUSING_FUND',
} as const;

/** Each child is counted once: a student or a disabled child is not among the dependent ones. */
export interface FamilySituation {
  isHeadOfFamily: boolean;
  dependentChildren: number;
  /** In higher education, without a grant. */
  studentChildren: number;
  disabledChildren: number;
}

export interface PayslipEmployer {
  weeklyHours: WeeklyHours;
  /** Notified by the CNSS to each school; `null` while it is unknown. */
  workAccidentRate: BasisPoints | null;
  owesTrainingTax: boolean;
  owesHousingFund: boolean;
}

export interface PayslipEmployee extends FamilySituation {
  /** `FLAT_15`: occasional work of somebody whose main activity is elsewhere. */
  taxRegime: 'SCALE' | 'FLAT_15';
  isCnssLiable: boolean;
}

/** A part of the month under one salary, or the time paid at one hourly rate. */
export type PaySegment =
  | { coveredDays: number; monthlySalary: Millimes }
  | { hourlyRate: Millimes; minutes: number };

export interface PayItem {
  code: string;
  /** A deduction comes off the net alone: an absence, which lowers the gross, is not one yet. */
  kind: 'EARNING' | 'DEDUCTION';
  amount: Millimes;
  isContributory: boolean;
  isTaxable: boolean;
  /** A bonus or arrears, not paid every month: taxed on the difference that it makes. */
  isExceptional: boolean;
}

export interface PayslipInput {
  /** The month of the pay, `YYYY-MM`. */
  period: string;
  /** The day on which it is paid, `YYYY-MM-DD`. */
  paymentDay: string;
  employer: PayslipEmployer;
  employee: PayslipEmployee;
  segments: readonly PaySegment[];
  items: readonly PayItem[];
}

export interface ComputedLine {
  code: string;
  /** What the amount is worked out from; for the tax of a month, the taxable income of the year. */
  base: Millimes;
  rate: BasisPoints | null;
  amount: Millimes;
}

/** A line that adds to the net or comes off it; its amount is never negative. */
export interface PayslipLine extends ComputedLine {
  kind: PayItem['kind'];
}

export type PayslipWarning = 'PARTIAL_MONTH' | 'UNDER_MINIMUM_WAGE';

export interface PayslipResult {
  rulesVersion: string;
  gross: Millimes;
  contributoryBase: Millimes;
  /** Of the usual pay alone, over a year; `null` when the scale plays no part. */
  taxableYear: Millimes | null;
  /** Below zero when the deductions pass the pay. */
  net: Millimes;
  lines: PayslipLine[];
  /** Charges of the employer, outside the net. */
  employerLines: ComputedLine[];
  warnings: PayslipWarning[];
  /** What the school has not given and that leaves out a line. */
  missing: string[];
}
