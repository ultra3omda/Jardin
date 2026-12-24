'use client';

import type { PaymentMethod } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import { pagePath, type PageRequest } from './list-page';
import type { Page } from './page';
import { withQuery } from './query-string';

const TILL = '/api/cash-register';
const EXPENSES = '/api/expenses';
const SUPPLIERS = '/api/suppliers';

/** The till, its closings, the expenses and the suppliers: writing in one changes the others. */
export const TILL_KEY = ['cash-register'] as const;

// The till

export type MovementKind = 'INCOME' | 'EXPENSE';

export interface CashMovement {
  id: string;
  kind: MovementKind;
  amount: number;
  label: string;
  createdAt: string;
  createdByName: string | null;
}

interface TillSession {
  id: string;
  openedAt: string;
  openedByName: string | null;
  openingFloat: number;
  notes: string | null;
}

interface WithMovements {
  totalIncome: number;
  totalExpense: number;
  /** The latest first. */
  movements: CashMovement[];
}

export interface OpenTill extends TillSession, WithMovements {
  /** What it should hold now. */
  liveExpected: number;
}

/** The amounts are missing from a till closed before they were kept. */
export interface Closure extends TillSession {
  closedAt: string | null;
  closedByName: string | null;
  expectedAmount: number | null;
  countedAmount: number | null;
  /** Counted less expected: below zero, money is missing. */
  variance: number | null;
}

export type ClosureDetail = Closure & WithMovements;

/** `null` while no till is open. */
export const useOpenTill = () =>
  useResource<OpenTill | null>([...TILL_KEY, 'current'], (token) =>
    apiGet(`${TILL}/current`, token),
  );

export const openTheTill = (
  token: string,
  opening: { openingFloat: number; notes?: string },
): Promise<OpenTill> => apiPost(`${TILL}/open`, token, opening);

export const addMovement = (
  token: string,
  { tillId, ...movement }: { tillId: string } & Pick<CashMovement, 'kind' | 'amount' | 'label'>,
): Promise<CashMovement> => apiPost(`${TILL}/${tillId}/movements`, token, movement);

/** `notes` is needed when the count is not what the till should hold. */
export const closeTheTill = (
  token: string,
  { tillId, ...count }: { tillId: string; countedAmount: number; notes?: string },
): Promise<Closure> => apiPost(`${TILL}/${tillId}/close`, token, count);

export const CLOSURES_KEY = [...TILL_KEY, 'closures'];

/** The latest first. */
export const listClosures = (token: string, page: PageRequest): Promise<Page<Closure>> =>
  apiGet(pagePath(`${TILL}/closures`, page), token);

export function useClosure(id: string) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: [...CLOSURES_KEY, id],
    queryFn: () => apiGet<ClosureDetail>(`${TILL}/closures/${id}`, token as string),
    enabled: Boolean(token),
  });
}

// Expenses

export interface Expense {
  id: string;
  category: string;
  amount: number;
  paidAt: string;
  /** One of `PAYMENT_METHODS`, or what an older version wrote. */
  method: string;
  reference: string | null;
  notes: string | null;
  supplierId: string | null;
  supplierName: string | null;
  /** The supplier left the list, but keeps its name on what it was paid. */
  isSupplierDeleted: boolean;
  recordedByName: string | null;
  /** Paid with the cash of a till. */
  isInTill: boolean;
  /** That till was closed since: the cash that comes back goes into the one that is open. */
  isTillClosed: boolean;
}

export interface ExpenseFilters {
  category?: string;
  supplierId?: string;
  /** `YYYY-MM-DD`, both days included. */
  from?: string;
  to?: string;
}

/** What can change once an expense is recorded: the till was counted with the rest. */
interface ExpenseDetails {
  category: string;
  /** `YYYY-MM-DD`. */
  paidAt: string;
  /** Empty for none, as the two others. */
  supplierId: string;
  reference: string;
  notes: string;
}

export interface NewExpense extends ExpenseDetails {
  amount: number;
  method: PaymentMethod;
}

export interface ExpensePage extends Page<Expense> {
  /** Over all the pages. */
  totalAmount: number;
}

export const EXPENSES_KEY = [...TILL_KEY, 'expenses'];

/** The latest first. */
export const listExpenses = (
  token: string,
  { page, pageSize, ...filters }: ExpenseFilters & PageRequest,
): Promise<ExpensePage> => apiGet(withQuery(EXPENSES, { ...filters, page, pageSize }), token);

export const createExpense = (token: string, expense: NewExpense): Promise<Expense> =>
  apiPost(EXPENSES, token, expense);

export const changeExpense = (
  token: string,
  { id, ...changes }: { id: string } & Partial<ExpenseDetails>,
): Promise<Expense> => apiPatch(`${EXPENSES}/${id}`, token, changes);

/** The cash it took goes back into its till, or into the one that is open once that is closed. */
export const deleteExpense = (token: string, id: string): Promise<null> =>
  apiDelete(`${EXPENSES}/${id}`, token);

// Suppliers

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  taxId: string | null;
  notes: string | null;
  /** The expenses that name it. */
  expenseCount: number;
}

/** Empty for what is not known. */
export type SupplierDetails = Record<'name' | 'phone' | 'email' | 'taxId' | 'notes', string>;

export const useSuppliers = () =>
  useResource<Supplier[]>([...TILL_KEY, 'suppliers'], (token) => apiGet(SUPPLIERS, token));

export const createSupplier = (token: string, supplier: SupplierDetails): Promise<Supplier> =>
  apiPost(SUPPLIERS, token, supplier);

export const changeSupplier = (
  token: string,
  { id, ...changes }: { id: string } & Partial<SupplierDetails>,
): Promise<Supplier> => apiPatch(`${SUPPLIERS}/${id}`, token, changes);

export const deleteSupplier = (token: string, id: string): Promise<null> =>
  apiDelete(`${SUPPLIERS}/${id}`, token);
