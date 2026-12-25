/**
 * The cash desk of the school. Mirrors apps/api/src/cash-register. Every address is written whole:
 * a test of the API (`mobile-addresses`) reads them here, and checks that they exist.
 */
import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';

export type MovementKind = 'INCOME' | 'EXPENSE';

export interface CashMovement {
  id: string;
  kind: MovementKind;
  amount: number;
  /** Written by a person, or the pupil and the invoice of a payment. */
  label: string;
  createdAt: string;
  createdByName: string | null;
}

/** The cash desk while it is open. */
export interface CashSession {
  id: string;
  openedAt: string;
  openedByName: string | null;
  openingFloat: number;
  totalIncome: number;
  totalExpense: number;
  /** What it should hold now. */
  liveExpected: number;
  /** The latest first. */
  movements: CashMovement[];
}

/** How a count ended. */
export interface Closure {
  id: string;
  expectedAmount: number;
  countedAmount: number;
  /** Counted less expected: below zero, money is missing. */
  variance: number;
}

const CURRENT_KEY = ['cash-register', 'current'];

const ALLOWED_ROLES = ['SCHOOL_ADMIN', 'STAFF'];

export function canAccessCashRegister(role: string | undefined): boolean {
  return role !== undefined && ALLOWED_ROLES.includes(role);
}

/** The open cash desk, `null` when there is none. Others than the direction and the staff ask nothing. */
export function useCurrentSession(role: string | undefined) {
  return useQuery({
    queryKey: CURRENT_KEY,
    queryFn: () => fetchApi<CashSession | null>('/api/cash-register/current'),
    enabled: canAccessCashRegister(role),
    staleTime: 30_000,
  });
}

const post = <Answer>(path: string, body: object): Promise<Answer> =>
  fetchApi<Answer>(path, { method: 'POST', body: JSON.stringify(body) });

export const openSession = (input: { openingFloat: number }): Promise<CashSession> =>
  post('/api/cash-register/open', input);

export interface NewMovement {
  sessionId: string;
  kind: MovementKind;
  amount: number;
  label: string;
}

export const addMovement = ({ sessionId, ...movement }: NewMovement): Promise<CashMovement> =>
  post(`/api/cash-register/${sessionId}/movements`, movement);

export interface Count {
  sessionId: string;
  countedAmount: number;
  /** Why it is not what was expected. */
  notes?: string;
}

export const closeSession = ({ sessionId, ...count }: Count): Promise<Closure> =>
  post(`/api/cash-register/${sessionId}/close`, count);
