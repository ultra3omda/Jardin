import type { ContractEndReason, FixedTermReason, PayBasis, SalaryStep } from '@ecole-saas/shared';

import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/http';

import type { PageRequest } from './list-page';
import type { Page } from './page';
import { withQuery } from './query-string';

/** Everything the screens know of the staff file. */
export const HR_KEY = ['hr'] as const;

/** Whose entry it is. The name comes with it: the lists of the staff lose those who left. */
export interface OfEmployee {
  userId: string;
  employeeName: string;
  /** `false` once they have left the school. */
  employeeActive: boolean;
  /** `false` for somebody who never opens Klasso: nothing is told to them here. */
  employeeHasAccess: boolean;
}

interface Written {
  id: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Contracts ───────────────────────────────────────────────────────────────
export type ContractType = 'CDI' | 'CDD' | 'VACATAIRE' | 'TEMPS_PARTIEL';
export type ContractStatus = 'ACTIVE' | 'ENDED';

/** A salary that replaces the one before it from a day on. */
export interface ContractSalaryStep extends SalaryStep {
  id: string;
}

export interface EmploymentContract extends Written, OfEmployee {
  type: ContractType;
  status: ContractStatus;
  /** A day, at midnight in UTC. */
  startDate: string;
  /** The term that was signed. `lastDayOfContract` says when it really stops. */
  endDate: string | null;
  /** Why it has a term, `2027-01-31` for the days of a trial period: what the law asks. */
  fixedTermReason: FixedTermReason | null;
  trialEndDate: string | null;
  trialRenewedUntil: string | null;
  /** The last day worked, and why. An employee is not told of one to come. */
  endedOn: string | null;
  endReason: ContractEndReason | null;
  /** What the salaries are: for a month, or for an hour. */
  payBasis: PayBasis;
  /** The salary of the first day, as decimal text. `salaryOn` gives the one of another day. */
  baseSalary: string;
  /** The oldest first. An employee is not told of those to come. */
  salarySteps: ContractSalaryStep[];
  currency: string;
  weeklyHours: number | null;
  /** For the direction only. */
  notes: string | null;
}

export interface ContractInput {
  userId: string;
  type: ContractType;
  startDate: string;
  endDate: string | null;
  payBasis: PayBasis;
  baseSalary: number;
  weeklyHours: number | null;
  fixedTermReason: FixedTermReason | null;
  trialEndDate: string | null;
  trialRenewedUntil: string | null;
  notes: string | null;
}

export interface ContractEnd {
  endedOn: string;
  endReason: ContractEndReason;
}

/** `null` empties a field; one that is left out stays as it is. */
export type ContractChanges = Partial<
  Omit<ContractInput, 'userId'> & Record<'endedOn' | 'endReason', string | null>
>;

const CONTRACTS = '/api/hr/contracts';

export const listContracts = (
  token: string,
  request: PageRequest & { userId?: string; status?: ContractStatus; dueSoon?: 'true' },
) => apiGet<Page<EmploymentContract>>(withQuery(CONTRACTS, { ...request }), token);

export const createContract = (token: string, input: ContractInput) =>
  apiPost<EmploymentContract>(CONTRACTS, token, input);

export const updateContract = (token: string, id: string, changes: ContractChanges) =>
  apiPatch<EmploymentContract>(`${CONTRACTS}/${id}`, token, changes);

/** A last day to come is a departure that is planned: the contract runs until then. */
export const endContract = (token: string, id: string, end: ContractEnd) =>
  apiPost<EmploymentContract>(`${CONTRACTS}/${id}/end`, token, end);

/** The same day sent again corrects its amount. */
export const changeSalary = (
  token: string,
  id: string,
  change: { effectiveOn: string; baseSalary: number },
) => apiPost<EmploymentContract>(`${CONTRACTS}/${id}/salary-steps`, token, change);

export const removeSalaryChange = (token: string, id: string, stepId: string) =>
  apiDelete(`${CONTRACTS}/${id}/salary-steps/${stepId}`, token);

export const deleteContract = (token: string, id: string) => apiDelete(`${CONTRACTS}/${id}`, token);

// ─── Leave ───────────────────────────────────────────────────────────────────
export type LeaveType = 'PAID' | 'SICK' | 'UNPAID' | 'OTHER';
/** Cancelled: it was accepted, then taken back by the direction. */
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveRequest extends Written, OfEmployee {
  type: LeaveType;
  status: LeaveStatus;
  startDate: string;
  /** The last day of the leave. */
  endDate: string;
  days: number;
  reason: string | null;
  /** Why it was refused, or what the direction added when it accepted. */
  reviewNote: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
}

export interface LeaveBalance {
  userId: string;
  year: number;
  allowanceDays: number;
  takenDays: number;
  remainingDays: number;
}

export interface LeaveInput {
  /** Whom it is for, when the direction writes it for somebody else. */
  userId?: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason?: string;
}

export type LeaveAnswer = { status: 'APPROVED' } | { status: 'REJECTED'; reviewNote: string };

const LEAVES = '/api/hr/leaves';

export const listLeaves = (
  token: string,
  request: PageRequest & { userId?: string; status?: LeaveStatus },
) => apiGet<Page<LeaveRequest>>(withQuery(LEAVES, { ...request }), token);

export interface BalanceRequest {
  /** Left out, the person who asks. */
  userId?: string;
  /** Left out, the year in progress. */
  year?: string;
}

export const getLeaveBalance = (token: string, { userId, year }: BalanceRequest) =>
  apiGet<LeaveBalance>(withQuery(`${LEAVES}/balance`, { userId, year }), token);

export const requestLeave = (token: string, input: LeaveInput) =>
  apiPost<LeaveRequest>(LEAVES, token, input);

export const answerLeave = (token: string, id: string, answer: LeaveAnswer) =>
  apiPost<LeaveRequest>(`${LEAVES}/${id}/review`, token, answer);

export const cancelLeave = (token: string, id: string) => apiDelete(`${LEAVES}/${id}`, token);

// ─── Payslips ────────────────────────────────────────────────────────────────
export type PayslipStatus = 'DRAFT' | 'ISSUED' | 'CANCELLED';
export type PayslipLineKind = 'EARNING' | 'DEDUCTION';

/** Decimal texts. */
interface PayslipAmounts {
  baseSalary: string;
  grossSalary: string;
  totalDeductions: string;
  netSalary: string;
}

export interface PayslipLine {
  id: string;
  label: string;
  kind: PayslipLineKind;
  amount: string;
}

/** What was issued for the same month, then cancelled. */
export interface CancelledPayslip extends PayslipAmounts {
  reason: string;
  issuedAt: string | null;
  cancelledAt: string;
}

export interface Payslip extends Written, OfEmployee, PayslipAmounts {
  /** `2026-11` */
  period: string;
  currency: string;
  status: PayslipStatus;
  issuedAt: string | null;
  /** For the direction only. */
  notes: string | null;
  components: PayslipLine[];
  /** Only with a single draft, when its contract does not cover the whole month. */
  partialMonth?: { firstDay: string; lastDay: string } | null;
  /** Only with a single draft, when the salary changed during its month. */
  salaryChange?: { effectiveOn: string; before: string } | null;
  /** Only with a single draft paid by the hour: what its month was worked out from. */
  hourlyPay?: { rate: string; weeklyHours: number; monthlyHours: string } | null;
  /** Only with a single payslip, not in a list. */
  cancelledVersions?: CancelledPayslip[];
}

const PAYSLIPS = '/api/hr/payslips';

export const listPayslips = (token: string, request: PageRequest) =>
  apiGet<Page<Payslip>>(withQuery(PAYSLIPS, { ...request }), token);

export const getPayslip = (token: string, id: string) =>
  apiGet<Payslip>(`${PAYSLIPS}/${id}`, token);

export const payslipPdfPath = (id: string): string => `${PAYSLIPS}/${id}/pdf`;

export const generatePayslip = (token: string, input: { userId: string; period: string }) =>
  apiPost<Payslip>(PAYSLIPS, token, input);

export const addPayslipLine = (
  token: string,
  id: string,
  line: { label: string; kind: PayslipLineKind; amount: number },
) => apiPost<Payslip>(`${PAYSLIPS}/${id}/components`, token, line);

export const removePayslipLine = (token: string, id: string, lineId: string) =>
  apiDelete<Payslip>(`${PAYSLIPS}/${id}/components/${lineId}`, token);

export const issuePayslip = (token: string, id: string) =>
  apiPost<Payslip>(`${PAYSLIPS}/${id}/issue`, token, {});

/** The employee reads the reason. */
export const cancelPayslip = (token: string, id: string, reason: string) =>
  apiPost<Payslip>(`${PAYSLIPS}/${id}/cancel`, token, { reason });

export const deletePayslip = (token: string, id: string) => apiDelete(`${PAYSLIPS}/${id}`, token);
