'use client';

/** G2 — The fees of the school: its catalogue, what each pupil owes, what is left to pay. */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

import { ApiError } from './api-error';
import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import type { PageRequest } from './list-page';
import { withQuery } from './query-string';

const BASE = '/api/billing';
const STUDENTS = '/api/students';

// ─── The catalogue ───────────────────────────────────────────────────────────

export const FEE_CATEGORIES = ['STANDARD', 'DIVERS', 'OPTIONNEL'] as const;
export type FeeCategory = (typeof FEE_CATEGORIES)[number];

export const FEE_RECURRENCES = ['ONCE', 'MONTHLY', 'TERM', 'YEARLY'] as const;
export type FeeRecurrence = (typeof FEE_RECURRENCES)[number];

export interface FeeType {
  id: string;
  name: string;
  category: FeeCategory;
  /** For one month or one term when the fee comes back that often, else the whole fee. */
  defaultAmount: number;
  recurrence: FeeRecurrence;
  /** The level it is meant for; `null` for everybody. */
  level: string | null;
  schoolYear: string;
  active: boolean;
  /** Pupils who have it. */
  assignedCount: number;
}

export type NewFeeType = Pick<
  FeeType,
  'name' | 'category' | 'defaultAmount' | 'recurrence' | 'schoolYear'
> & { level?: string };

export type FeeTypeChanges = Partial<Pick<FeeType, 'name' | 'defaultAmount' | 'active'>>;

export const listFeeTypes = (token: string): Promise<FeeType[]> =>
  apiGet(`${BASE}/fee-types`, token);

export const createFeeType = (token: string, fee: NewFeeType): Promise<FeeType> =>
  apiPost(`${BASE}/fee-types`, token, fee);

export const updateFeeType = (
  token: string,
  id: string,
  changes: FeeTypeChanges,
): Promise<FeeType> => apiPatch(`${BASE}/fee-types/${id}`, token, changes);

/** 409 `FEE_TYPE_ASSIGNED` while pupils have it, unless it is taken back from them. */
export const deleteFeeType = (
  token: string,
  id: string,
  { takenBack = false }: { takenBack?: boolean } = {},
): Promise<null> =>
  apiDelete(
    withQuery(`${BASE}/fee-types/${id}`, { assignments: takenBack ? 'cancel' : undefined }),
    token,
  );

// ─── What each pupil owes ────────────────────────────────────────────────────

export type FeeAssignmentStatus = 'DUE' | 'PARTIAL' | 'PAID' | 'CANCELLED';

export interface FeeInstalment {
  id: string;
  label: string;
  /** `YYYY-MM-DD`. */
  dueDate: string;
  amount: number;
  /** What is left to pay of it. */
  left: number;
  invoiceId: string | null;
}

export interface FeeAssignment {
  id: string;
  studentId: string;
  studentName: string;
  /** No longer at the school. */
  studentLeft: boolean;
  classId: string | null;
  className: string | null;
  feeTypeId: string;
  feeName: string;
  schoolYear: string;
  status: FeeAssignmentStatus;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  /** An advance taken off the instalments in the past, which nobody is asked for. */
  untrackedAdvance: number;
  installments: FeeInstalment[];
}

export interface FeeAssignmentFilter {
  classId?: string;
  feeTypeId?: string;
  schoolYear?: string;
  /** Those that were taken back, instead of those in force. */
  takenBack?: boolean;
}

export const listFeeAssignments = (
  token: string,
  { takenBack, ...request }: PageRequest & FeeAssignmentFilter,
): Promise<{ items: FeeAssignment[]; total: number }> =>
  apiGet(
    withQuery(`${BASE}/fee-assignments`, {
      ...request,
      cancelled: takenBack ? 'true' : undefined,
    }),
    token,
  );

export const changeFeeAmount = (
  token: string,
  { id, totalAmount }: Pick<FeeAssignment, 'id' | 'totalAmount'>,
): Promise<FeeAssignment> => apiPatch(`${BASE}/fee-assignments/${id}`, token, { totalAmount });

/** What became of the invoices a fee was on. */
export interface FeeTakenBack {
  /** How many were cancelled. */
  invoices: number;
  /** What else they asked for, which has to be invoiced again. */
  leftToInvoice: number;
  /** The part of it that is past due. */
  lateToInvoice: number;
}

/** Takes a fee back from a pupil. The invoices it is on go with it, or nothing changes. */
export const takeFeeBack = (
  token: string,
  { id, withInvoices }: { id: string; withInvoices: boolean },
): Promise<FeeTakenBack> =>
  apiPost(`${BASE}/fee-assignments/${id}/cancel`, token, { withInvoices });

// ─── Giving a fee ────────────────────────────────────────────────────────────

/** A fee, for the pupils of a class or of a level, or for some of them. */
export interface FeeToAssign {
  feeTypeId: string;
  classId?: string;
  level?: string;
  /** Only these ones; everybody when left out. */
  studentIds?: string[];
  /** The one of the catalogue when left out; zero for a scholarship. */
  amount?: number;
  advanceAmount?: number;
  installments: number;
  firstDueDate: string;
  /** Gives it again to those from whom it was taken back. */
  reassignCancelled?: boolean;
}

export interface FeePupil {
  id: string;
  name: string;
  className: string | null;
}

/** What would happen; nothing is written yet. */
export interface FeeAssignmentPreview {
  students: FeePupil[];
  alreadyAssigned: number;
  cancelledBefore: FeePupil[];
  perStudent: {
    total: number;
    installments: Pick<FeeInstalment, 'label' | 'dueDate' | 'amount'>[];
  };
}

export const previewFeeAssignment = (
  token: string,
  fee: FeeToAssign,
): Promise<FeeAssignmentPreview> => apiPost(`${BASE}/fee-assignments/preview`, token, fee);

/** Counted in pupils. */
export interface AssignedFee {
  created: number;
  /** They had it already. */
  skipped: number;
}

export const assignFee = (token: string, fee: FeeToAssign): Promise<AssignedFee> =>
  apiPost(`${BASE}/fee-assignments/bulk`, token, fee);

// ─── What is left to pay ─────────────────────────────────────────────────────

/** The most instalments a list holds: the oldest ones. */
export const MOST_UNPAID = 1000;

export interface UnpaidInstalment {
  installmentId: string;
  studentId: string;
  studentName: string;
  studentLeft: boolean;
  className: string | null;
  schoolYear: string;
  feeName: string;
  label: string;
  /** Midnight UTC of the day. */
  dueDate: string;
  /** What is left to pay of it. */
  amount: number;
  installmentAmount: number;
  invoiceId: string | null;
}

export interface UnpaidFilter {
  when: 'late' | 'upcoming';
  studentId?: string;
  classId?: string;
  feeTypeId?: string;
  schoolYear?: string;
}

export const listUnpaid = (token: string, filter: UnpaidFilter): Promise<UnpaidInstalment[]> =>
  apiGet(withQuery(`${BASE}/unpaid`, { ...filter }), token);

export interface InvoicedInstalments {
  /** One per pupil and per due day. */
  invoices: number;
  /** Already invoiced, paid or taken back in the meantime. */
  skipped: number;
}

export const invoiceInstalments = (
  token: string,
  installmentIds: string[],
): Promise<InvoicedInstalments> => apiPost(`${BASE}/unpaid/invoice`, token, { installmentIds });

/** Counted in pupils. The messages leave after the answer. */
export interface Reminders {
  sent: number;
  /** Among them: no SMS, for want of a phone number. */
  withoutPhone: number;
  /** Beside them: no SMS, mail or notification. The parents have to open Klasso to know. */
  outOfReach: Pick<FeePupil, 'id' | 'name'>[];
  /** No parent of theirs has an account: there is nobody to write to. */
  withoutParent: Pick<FeePupil, 'id' | 'name'>[];
  skipped: Record<'recentlyReminded' | 'notDue' | 'left', number>;
}

export const remindParents = (token: string, installmentIds: string[]): Promise<Reminders> =>
  apiPost(`${BASE}/unpaid/remind`, token, { installmentIds });

// ─── A pupil who leaves with something to pay ────────────────────────────────

/** What the pupil owes: past due or invoiced, and still to come. */
export interface OpenBalance {
  due: number;
  upcoming: number;
}

/** What becomes of the instalments to come. */
export type OpenBalanceChoice = 'cancel' | 'keep';

export const archiveStudentOwing = (
  token: string,
  { id, openBalance }: { id: string; openBalance: OpenBalanceChoice },
): Promise<null> => apiDelete(withQuery(`${STUDENTS}/${id}`, { openBalance }), token);

// ─── In the screens ──────────────────────────────────────────────────────────

export const FEE_ASSIGNMENTS_KEY = ['fees', 'assignments'];

export const useFeeTypes = (): UseResourceResult<FeeType[]> =>
  useResource(['fees', 'fee-types'], listFeeTypes);

export const useUnpaid = (filter: UnpaidFilter): UseResourceResult<UnpaidInstalment[]> =>
  useResource(['fees', 'unpaid', filter], (token) => listUnpaid(token, filter));

/** What shows money owed: a fee that is assigned, invoiced or taken back changes them all. */
const OUTDATED = ['fees', 'billing', 'dashboard'];

/**
 * A write about fees, done once the lists on screen are up to date. A refusal often means
 * that they were not: they are read again then too.
 */
export function useFeeWrite<Input, Answer>(send: (token: string, input: Input) => Promise<Answer>) {
  const token = useAuthStore((s) => s.accessToken);
  const client = useQueryClient();
  const readAgain = () =>
    Promise.all(OUTDATED.map((root) => client.invalidateQueries({ queryKey: [root] })));
  return useMutation({
    mutationFn: (input: Input) => send(requireToken(token), input),
    onSuccess: readAgain,
    onError: () => void readAgain(),
  });
}

/** What the API adds to this refusal, such as a count; `null` for any other error. */
export function refusalDetail<Detail>(error: unknown, code: string): Detail | null {
  return error instanceof ApiError && error.code === code ? (error.body as Detail) : null;
}
