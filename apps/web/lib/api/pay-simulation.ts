import type { EmployerNeed, PayslipWarning } from '@ecole-saas/shared';

import { apiPost } from './http';
import type { TaxRegime } from './legal-files';

// A pay worked out from the legal values, to be read and forgotten: nothing of it is kept.

/** Amounts are in dinars, for the month. */
export interface PayToSimulate {
  /** `2027-01` */
  period: string;
  /** The tax follows the day of the payment. */
  isPaidNextMonth: boolean;
  monthlySalary: number;
  allowances?: number;
  exceptionalPay?: number;
  exemptPay?: number;
  isHeadOfFamily: boolean;
  dependentChildren: number;
  studentChildren: number;
  disabledChildren: number;
  taxRegime: TaxRegime;
  isCnssLiable: boolean;
}

/** Amounts come as text, to the millime; rates in ten-thousandths: 918 is 9.18 %. */
export interface SimulatedCharge {
  code: string;
  base: string;
  rate: number | null;
  amount: string;
}

export interface SimulatedLine extends SimulatedCharge {
  kind: 'EARNING' | 'DEDUCTION';
}

export interface PaySimulation {
  rulesVersion: string;
  period: string;
  paymentDay: string;
  lines: SimulatedLine[];
  gross: string;
  deductions: string;
  net: string;
  employerLines: SimulatedCharge[];
  employerCost: string;
  warnings: PayslipWarning[];
  /** What the school has not said, and changes what it pays. */
  missing: EmployerNeed[];
}

export const simulatePay = (token: string, pay: PayToSimulate) =>
  apiPost<PaySimulation>('/api/hr/payslip-simulations', token, pay);
