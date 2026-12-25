'use client';

/** G2 — The invoices that a fee is on: what goes with it, and what holds it. */

import { useQuery } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { apiGet } from './http';

export interface FeeInvoice {
  id: string;
  number: string | null;
  title: string;
  /** Nothing was received on it. */
  canBeCancelled: boolean;
}

export interface FeeInvoices {
  /** The first due first. */
  invoices: FeeInvoice[];
  /** What else is on those that can be cancelled: it would have to be invoiced again. */
  otherFees: { feeName: string; amount: number }[];
  paidAmount: number;
  /** What the fee can be lowered to, once those that can be cancelled are. */
  lowestAmount: number;
  /** A parent will read that they are cancelled. */
  parentsTold: boolean;
}

/**
 * Read each time the question is asked, and when the person comes back to it: something may have
 * been paid or cancelled since. Its key is not one of `fees`, all read again after a write: once
 * the fee is taken back, there is nothing left to read here.
 */
export function useFeeInvoices(assignmentId: string, { enabled }: { enabled: boolean }) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['fee-invoices', assignmentId],
    queryFn: () =>
      apiGet<FeeInvoices>(
        `/api/billing/fee-assignments/${assignmentId}/invoices`,
        requireToken(token),
      ),
    enabled: enabled && !!token,
    staleTime: 0,
    gcTime: 0,
  });
}
