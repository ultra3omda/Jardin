/**
 * The invoices of the school. Mirrors apps/api/src/billing. Every address is written whole: a test
 * of the API (`mobile-addresses`) reads them here, and checks that they exist.
 */
import type { PaymentMethod } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { saveFile } from '@/lib/save-file';
import { fetchApi, fetchApiBlob } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';
import { usePagedList } from './use-paged-list';

/** Never "late": an invoice that is late can be partly paid too, see `isOverdue`. */
export type InvoiceStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'CANCELLED';

/** What a list can be narrowed to. `UNPAID` is all that is left to pay, late or not. */
export type InvoiceFilter = 'UNPAID' | 'OVERDUE' | 'PAID';

export interface BillingStats {
  totalBilled: number;
  /** Payments received. */
  totalPaid: number;
  /** Left to pay, not late yet. */
  totalPending: number;
  totalOverdue: number;
}

export interface Payment {
  id: string;
  amount: number;
  /** One of `PAYMENT_METHODS`, or what an older version or an import wrote. */
  method: string;
  reference: string | null;
  paidAt: string;
  /** Whether cash went into the cash desk; only said of an invoice read alone. */
  isInTill?: boolean;
}

export interface Invoice {
  id: string;
  /** "2027-000123"; the oldest ones may have none. */
  number: string | null;
  /** Null when it is for no pupil in particular. */
  studentName: string | null;
  className: string | null;
  title: string;
  amount: number;
  paidAmount: number;
  /** What is left to pay. */
  balance: number;
  currency: string;
  status: InvoiceStatus;
  isOverdue: boolean;
  dueDate: string;
  payments: Payment[];
}

export interface NewInvoice {
  studentId?: string;
  title: string;
  /** `YYYY-MM-DD`. */
  dueDate: string;
  items: { label: string; quantity: number; unitPrice: number }[];
}

export interface NewPayment {
  amount: number;
  method: PaymentMethod;
  reference?: string;
  /** `YYYY-MM-DD`; left out, it is today at the school. */
  paidOn?: string;
}

export const BILLING_KEYS = {
  stats: ['billing', 'stats'] as const,
  invoices: ['billing', 'invoices'] as const,
};

export function useBillingStats() {
  return useQuery({
    queryKey: BILLING_KEYS.stats,
    queryFn: () => fetchApi<BillingStats>('/api/billing/stats'),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** The latest first; searched by the name of the pupil or the number of the invoice. */
export function useInvoices(filter?: InvoiceFilter) {
  return usePagedList<Invoice>(BILLING_KEYS.invoices, '/api/billing/invoices', { status: filter });
}

export const readInvoice = (id: string): Promise<Invoice> =>
  fetchApi<Invoice>(`/api/billing/invoices/${id}`);

/** One invoice as it is now: a colleague may have recorded a payment since the list was read. */
export function useInvoice(id: string) {
  return useQuery({
    queryKey: [...BILLING_KEYS.invoices, 'one', id],
    queryFn: () => readInvoice(id),
    staleTime: 0,
    gcTime: 0,
  });
}

/** The invoice on paper, for the direction and for the family it is sent to. */
export const invoicePdfPath = (id: string): string => `/api/billing/invoices/${id}/pdf`;

export const receiptPath = (invoiceId: string, paymentId: string): string =>
  `/api/billing/invoices/${invoiceId}/payments/${paymentId}/receipt/pdf`;

/** Only the web build can keep a document: the phone app has nowhere to put one yet. */
export const canSaveDocuments = (): boolean => Platform.OS === 'web';

/** Saves an invoice or a receipt on the computer of the person. */
export async function saveDocument(path: string, fileName: string): Promise<void> {
  saveFile(await fetchApiBlob(path), fileName);
}

export const createInvoice = (input: NewInvoice): Promise<Invoice> =>
  fetchApi<Invoice>('/api/billing/invoices', { method: 'POST', body: JSON.stringify(input) });

export const recordPayment = (invoiceId: string, payment: NewPayment): Promise<Invoice> =>
  fetchApi<Invoice>(`/api/billing/invoices/${invoiceId}/payments`, {
    method: 'POST',
    body: JSON.stringify(payment),
  });
