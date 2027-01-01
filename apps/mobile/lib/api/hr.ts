import type { ContractEndReason, FixedTermReason, PayBasis, SalaryStep } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';
import { openDocument } from './documents';
import { LIVE_DATA_STALE_MS } from './live-data';
import { usePagedList } from './use-paged-list';

/**
 * The staff file: contracts, leave and payslips (apps/api/src/hr). The direction reads those of
 * everybody; an employee gets their own, and never a payslip that is still a draft.
 */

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

const post = <T>(path: string, body: object = {}): Promise<T> =>
  fetchApi<T>(path, { method: 'POST', body: JSON.stringify(body) });

const remove = <T = void>(path: string): Promise<T> => fetchApi<T>(path, { method: 'DELETE' });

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
  /** `2026-09-01` */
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
  Omit<ContractInput, 'userId'> & { [Field in keyof ContractEnd]: ContractEnd[Field] | null }
>;

/** The latest first; searched by name for the direction. */
export function useContracts() {
  return usePagedList<EmploymentContract>([...HR_KEY, 'contracts'], '/api/hr/contracts');
}

export const createContract = (input: ContractInput) =>
  post<EmploymentContract>('/api/hr/contracts', input);

export const updateContract = (id: string, changes: ContractChanges) =>
  fetchApi<EmploymentContract>(`/api/hr/contracts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });

/** A last day to come is a departure that is planned: the contract runs until then. */
export const endContract = (id: string, end: ContractEnd) =>
  post<EmploymentContract>(`/api/hr/contracts/${id}/end`, end);

/** The same day sent again corrects its amount. */
export const changeSalary = (id: string, change: { effectiveOn: string; baseSalary: number }) =>
  post<EmploymentContract>(`/api/hr/contracts/${id}/salary-steps`, change);

export const removeSalaryChange = (id: string, stepId: string) =>
  remove(`/api/hr/contracts/${id}/salary-steps/${stepId}`);

export const deleteContract = (id: string) => remove(`/api/hr/contracts/${id}`);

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

/** The latest first; searched by name for the direction. */
export function useLeaves(status?: LeaveStatus) {
  return usePagedList<LeaveRequest>([...HR_KEY, 'leaves'], '/api/hr/leaves', { status });
}

interface BalanceRequest {
  /** Left out, the person who asks. */
  userId?: string;
  /** Left out, the year in progress. */
  year?: string;
  isNeeded?: boolean;
}

/** The paid leave of somebody in a year. */
export function useLeaveBalance({ userId, year, isNeeded = true }: BalanceRequest = {}) {
  const asked = new URLSearchParams({ ...(userId && { userId }), ...(year && { year }) });
  return useQuery({
    queryKey: [...HR_KEY, 'leaves', 'balance', userId || null, year ?? null],
    queryFn: () => fetchApi<LeaveBalance>(`/api/hr/leaves/balance?${asked}`),
    staleTime: LIVE_DATA_STALE_MS,
    enabled: isNeeded,
  });
}

export const requestLeave = (input: LeaveInput) => post<LeaveRequest>('/api/hr/leaves', input);

export const answerLeave = (id: string, answer: LeaveAnswer) =>
  post<LeaveRequest>(`/api/hr/leaves/${id}/review`, answer);

export const cancelLeave = (id: string) => remove(`/api/hr/leaves/${id}`);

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
  components: PayslipLine[];
  /** The days that the contract covers, on a single draft when they are not the whole month. */
  partialMonth?: { firstDay: string; lastDay: string } | null;
  /** Only with a single draft, when the salary changed during its month. */
  salaryChange?: { effectiveOn: string; before: string } | null;
  /** Only with a single draft paid by the hour: what its month was worked out from. */
  hourlyPay?: { rate: string; weeklyHours: number; monthlyHours: string } | null;
  /** Only with a single payslip, not in a list. */
  cancelledVersions?: CancelledPayslip[];
}

/** The latest month first; searched by name for the direction. */
export function usePayslips() {
  return usePagedList<Payslip>([...HR_KEY, 'payslips', 'list'], '/api/hr/payslips');
}

export function usePayslip(id: string) {
  return useQuery({
    queryKey: [...HR_KEY, 'payslips', id],
    queryFn: () => fetchApi<Payslip>(`/api/hr/payslips/${id}`),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** The payslip to print: saved by a computer, shown by the browser of a phone. */
export function openPayslipPdf(id: string, name: string): Promise<void> {
  return openDocument(`/api/hr/payslips/${id}/pdf`, name);
}

export const generatePayslip = (input: { userId: string; period: string }) =>
  post<Payslip>('/api/hr/payslips', input);

export type NewPayslipLine = Omit<PayslipLine, 'id' | 'amount'> & { amount: number };

export const addPayslipLine = (id: string, line: NewPayslipLine) =>
  post<Payslip>(`/api/hr/payslips/${id}/components`, line);

export const removePayslipLine = (id: string, lineId: string) =>
  remove<Payslip>(`/api/hr/payslips/${id}/components/${lineId}`);

export const issuePayslip = (id: string) => post<Payslip>(`/api/hr/payslips/${id}/issue`);

/** The employee reads the reason. */
export const cancelPayslip = (id: string, reason: string) =>
  post<Payslip>(`/api/hr/payslips/${id}/cancel`, { reason });

export const deletePayslip = (id: string) => remove(`/api/hr/payslips/${id}`);
