import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchApi } from './client';

/**
 * G1 — Caisse (admin/staff). Caisse du jour : session ouverte + clôture.
 * Miroir de apps/api/src/cash-register/cash-register.controller.ts
 * (routes /api/cash-register).
 */
export type MovementKind = 'INCOME' | 'EXPENSE';

export interface CashMovement {
  id: string;
  kind: MovementKind;
  amount: number;
  label: string;
}

export interface CashSession {
  id: string;
  openingFloat: number;
  status: 'OPEN';
  movements: CashMovement[];
  liveExpected: number;
}

export interface CloseSessionResult {
  expectedAmount: number;
  countedAmount: number;
  variance: number;
  status: 'CLOSED';
}

/** Les montants sont des `Decimal` côté API : ils arrivent en texte ('12.500'). */
type WithTextAmounts<T, K extends keyof T> = Omit<T, K> & Record<K, string | number>;

type ApiCashMovement = WithTextAmounts<CashMovement, 'amount'>;

type ApiCashSession = WithTextAmounts<
  Omit<CashSession, 'movements'>,
  'openingFloat' | 'liveExpected'
> & { movements: ApiCashMovement[] };

type ApiCloseSessionResult = WithTextAmounts<
  CloseSessionResult,
  'expectedAmount' | 'countedAmount' | 'variance'
>;

function readSession(session: ApiCashSession): CashSession {
  return {
    ...session,
    openingFloat: Number(session.openingFloat),
    liveExpected: Number(session.liveExpected),
    movements: session.movements.map((m) => ({ ...m, amount: Number(m.amount) })),
  };
}

function readClosure(result: ApiCloseSessionResult): CloseSessionResult {
  return {
    ...result,
    expectedAmount: Number(result.expectedAmount),
    countedAmount: Number(result.countedAmount),
    variance: Number(result.variance),
  };
}

export const CASH_REGISTER_KEYS = {
  current: ['cash-register', 'current'] as const,
};

const ALLOWED_ROLES = ['SCHOOL_ADMIN', 'STAFF'];

export function canAccessCashRegister(role: string | undefined): boolean {
  return role !== undefined && ALLOWED_ROLES.includes(role);
}

/**
 * Endpoint admin/staff. On passe le rôle pour ne fetcher que quand c'est
 * autorisé — évite le 403 pour les autres personas. Renvoie `null` quand
 * aucune caisse n'est ouverte.
 */
export function useCurrentSession(role: string | undefined) {
  return useQuery({
    queryKey: CASH_REGISTER_KEYS.current,
    queryFn: async () => {
      const session = await fetchApi<ApiCashSession | null>('/api/cash-register/current');
      return session && readSession(session);
    },
    enabled: canAccessCashRegister(role),
    staleTime: 30_000,
  });
}

export function useCloseSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sessionId,
      countedAmount,
    }: {
      sessionId: string;
      countedAmount: number;
    }) => {
      const result = await fetchApi<ApiCloseSessionResult>(
        `/api/cash-register/${sessionId}/close`,
        { method: 'POST', body: JSON.stringify({ countedAmount }) },
      );
      return readClosure(result);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CASH_REGISTER_KEYS.current });
    },
  });
}

export interface OpenSessionInput {
  openingFloat: number;
  notes?: string;
}

/** Ouvre la caisse du jour. */
export function useOpenSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OpenSessionInput) =>
      fetchApi<CashSession>('/api/cash-register/open', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CASH_REGISTER_KEYS.current });
    },
  });
}

export interface AddMovementInput {
  sessionId: string;
  kind: MovementKind;
  amount: number;
  label: string;
}

/** Ajoute un encaissement / décaissement à la session ouverte. */
export function useAddMovement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, kind, amount, label }: AddMovementInput) =>
      fetchApi<CashMovement>(`/api/cash-register/${sessionId}/movements`, {
        method: 'POST',
        body: JSON.stringify({ kind, amount, label }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CASH_REGISTER_KEYS.current });
    },
  });
}

export function formatAmount(amount: number, currency = 'TND'): string {
  return `${amount.toFixed(3)} ${currency}`;
}

export function sumByKind(movements: CashMovement[], kind: MovementKind): number {
  return movements.reduce((acc, m) => (m.kind === kind ? acc + m.amount : acc), 0);
}
