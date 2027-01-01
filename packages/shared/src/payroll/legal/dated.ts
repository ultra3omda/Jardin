import type { BasisPoints, Millimes } from '../millimes';

/** The two weekly regimes of the labour code. */
export type WeeklyHours = 40 | 48;

export interface TaxBracket {
  /** The rate bears on what passes this income of the year. */
  above: Millimes;
  rate: BasisPoints;
}

export interface SolidarityRule {
  rate: BasisPoints;
  /** Nothing is owed up to this income of the year; above it, the rate bears on all of it. */
  exemptUpTo: Millimes;
}

/** What the law fixes for a pay. Amounts are for a year unless the name says otherwise. */
export interface LegalRules {
  incomeTaxScale: readonly TaxBracket[];
  professionalExpenses: { rate: BasisPoints; yearlyMaximum: Millimes };
  headOfFamilyDeduction: Millimes;
  childDeduction: { amount: Millimes; maximumChildren: number };
  studentChildDeduction: Millimes;
  disabledChildDeduction: Millimes;
  paysPerYear: number;
  occasionalWorkWithholding: BasisPoints;
  solidarity: SolidarityRule;
  cnssEmployee: BasisPoints;
  cnssEmployer: BasisPoints;
  jobLossFundEmployee: BasisPoints;
  jobLossFundEmployer: BasisPoints;
  trainingTax: BasisPoints;
  housingFund: BasisPoints;
  /** In hundredths of an hour: 17333 is 173.33 hours. */
  monthlyHours: Readonly<Record<WeeklyHours, number>>;
  minimumMonthlyWage: Readonly<Record<WeeklyHours, Millimes>>;
  minimumHourlyWage: Readonly<Record<WeeklyHours, Millimes>>;
  /** What somebody paid the minimum wage receives with it, each month. */
  minimumWageTransport: Millimes;
  minimumWageAttendance: Millimes;
}

export interface LegalValue<T> {
  /** The name of the value in the table that the accountant signs. */
  id: string;
  value: T;
  /** The day from which the value is used here; the law behind it may be older. */
  from: string;
  /** What chooses the value: the month of the pay, or the day on which it is paid. */
  criterion: 'PERIOD' | 'PAYMENT_DAY';
  /** The text and its article, as the accountant reads them. */
  basis: string;
  source: string;
  /** `CONFIRMED`: found again by a second search in extracts, not read in the official text. */
  status: 'CONFIRMED' | 'TO_CONFIRM';
}

export type DatedRules = {
  readonly [Rule in keyof LegalRules]: Readonly<LegalValue<LegalRules[Rule]>>;
};

/** What changes on a day; the first file holds the whole state of the law on its own. */
export type LegalFile = Partial<DatedRules>;

export interface LegalValues {
  rulesVersion: string;
  period: string;
  paymentDay: string;
  rules: DatedRules;
}

export class NoLegalValueError extends Error {
  constructor(what: string) {
    super(`No legal value: ${what}`);
    this.name = 'NoLegalValueError';
  }
}
