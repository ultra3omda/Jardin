'use client';

import type { PaymentMethod } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { InvoiceFilter } from '@/lib/billing/invoice-filters';
import { useResource } from '@/lib/hooks/use-resource';

import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import type { PageRequest } from './list-page';
import type { Page } from './page';
import { withQuery } from './query-string';

const BASE = '/api/billing';
const INVOICES = `${BASE}/invoices`;

/** Everything the screens know of invoices: `useMoneyWrite` reads it again after a change. */
export const BILLING_KEY = ['billing'];

/** The API works it out from the payments and the due date. Being late is told apart. */
export type InvoiceStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'CANCELLED';

export interface InvoiceLine {
  id: string;
  label: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  /** A `PaymentMethod`, or what an older version wrote. */
  method: string;
  reference: string | null;
  paidAt: string;
  /** Told to the direction only, on the page of one invoice, like the two that follow. */
  notes?: string | null;
  recordedByName?: string | null;
  /** Cash is in a till when one was open. */
  isInTill?: boolean;
}

export interface Invoice {
  id: string;
  /** `2026-000123`. Null for one written while Klasso was being updated. */
  number: string | null;
  studentId: string | null;
  studentName: string | null;
  className: string | null;
  title: string;
  amount: number;
  paidAmount: number;
  /** What is left to pay: nothing once it is cancelled. */
  balance: number;
  currency: string;
  status: InvoiceStatus;
  isOverdue: boolean;
  dueDate: string;
  notes: string | null;
  createdAt: string;
  /** One at least: the title of an old invoice stands for the lines it was kept without. */
  items: InvoiceLine[];
  /** The first received first. */
  payments: InvoicePayment[];
}

/** What recording a payment answers. */
export interface PaidInvoice extends Invoice {
  /** Which of its payments was just recorded. Left out by an API older than this page. */
  recordedPaymentId?: string;
}

export interface InvoiceTotals {
  totalBilled: number;
  totalPaid: number;
  /** Left to pay and not late yet. */
  totalPending: number;
  totalOverdue: number;
  pendingCount: number;
  overdueCount: number;
}

export interface InvoiceFilters {
  status?: InvoiceFilter | '';
  classId?: string;
  /** Due dates, `YYYY-MM-DD`, both included. */
  from?: string;
  to?: string;
}

export interface NewInvoice {
  title: string;
  studentId?: string;
  /** `YYYY-MM-DD`. */
  dueDate: string;
  notes?: string;
  items: { label: string; quantity: number; unitPrice: number }[];
}

export interface InvoiceChanges {
  dueDate?: string;
  /** Empty to remove them. */
  notes?: string;
}

export interface NewPayment {
  amount: number;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  /** `YYYY-MM-DD`, today when left out. */
  paidOn?: string;
}

/** What the direction reads above its invoices. */
export const useInvoiceTotals = () =>
  useResource<InvoiceTotals>([...BILLING_KEY, 'stats'], (token) => apiGet(`${BASE}/stats`, token));

/** The latest first. `search` holds words of the name of a pupil, or a number. */
export const listInvoices = (
  token: string,
  { page, pageSize, search, ...filters }: InvoiceFilters & PageRequest,
): Promise<Page<Invoice>> =>
  apiGet(withQuery(INVOICES, { ...filters, search, page, pageSize }), token);

/** The invoices of the children of a parent. */
export const useMyInvoices = () =>
  useResource<Page<Invoice>>([...BILLING_KEY, 'mine'], (token) =>
    apiGet(`${BASE}/my-invoices`, token),
  );

export const readInvoice = (token: string, id: string): Promise<Invoice> =>
  apiGet(`${INVOICES}/${id}`, token);

/** One invoice as the direction opens it. `known` is shown until it arrives. */
export function useInvoice(id: string, known?: Invoice) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: [...BILLING_KEY, 'invoice', id],
    queryFn: () => readInvoice(token as string, id),
    enabled: Boolean(token),
    placeholderData: known,
  });
}

export const createInvoice = (token: string, invoice: NewInvoice): Promise<Invoice> =>
  apiPost(INVOICES, token, invoice);

export const changeInvoice = (
  token: string,
  { id, ...changes }: InvoiceChanges & { id: string },
): Promise<Invoice> => apiPatch(`${INVOICES}/${id}`, token, changes);

export const cancelInvoice = (token: string, id: string): Promise<null> =>
  apiDelete(`${INVOICES}/${id}`, token);

export const recordPayment = (
  token: string,
  { invoiceId, ...payment }: NewPayment & { invoiceId: string },
): Promise<PaidInvoice> => apiPost(`${INVOICES}/${invoiceId}/payments`, token, payment);

export const undoPayment = (
  token: string,
  { invoiceId, paymentId, reason }: { invoiceId: string; paymentId: string; reason: string },
): Promise<Invoice> =>
  apiPost(`${INVOICES}/${invoiceId}/payments/${paymentId}/reversal`, token, { reason });

export const invoicePdfPath = (id: string): string => `${INVOICES}/${id}/pdf`;

export const receiptPath = (id: string, paymentId: string): string =>
  `${INVOICES}/${id}/payments/${paymentId}/receipt/pdf`;
