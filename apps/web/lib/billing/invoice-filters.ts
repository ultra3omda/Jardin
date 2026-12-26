/**
 * What a list of invoices can be narrowed to. Some hold for several states: an invoice to pay
 * may be paid in part, and a late one too.
 */
export const INVOICE_FILTERS = [
  'UNPAID',
  'PENDING',
  'PARTIAL',
  'OVERDUE',
  'PAID',
  'CANCELLED',
] as const;

export type InvoiceFilter = (typeof INVOICE_FILTERS)[number];
