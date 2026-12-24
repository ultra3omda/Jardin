import type { InvoiceItem, Payment, Prisma } from '@prisma/client';

import type {
  InvoiceItemResponseDto,
  InvoiceResponseDto,
  PaymentResponseDto,
} from './dto/billing.dto';
import { invoiceStateOf } from './invoice-state';

/** What every answer about an invoice is made from. */
export const INVOICE_DETAIL = {
  items: true,
  payments: { orderBy: [{ paidAt: 'asc' }, { id: 'asc' }] },
  student: { select: { firstName: true, lastName: true, class: { select: { name: true } } } },
} satisfies Prisma.InvoiceInclude;

export type InvoiceWithDetail = Prisma.InvoiceGetPayload<{ include: typeof INVOICE_DETAIL }>;

/** An invoice as every screen reads it: amounts are numbers, to the millime. */
export function toInvoiceResponse(invoice: InvoiceWithDetail, today: string): InvoiceResponseDto {
  const { student } = invoice;
  const { status, paidAmount, balance, isOverdue } = invoiceStateOf(invoice, today);
  return {
    id: invoice.id,
    tenantId: invoice.tenantId,
    number: invoice.number,
    studentId: invoice.studentId,
    studentName: student && `${student.firstName} ${student.lastName}`.trim(),
    // The `classroom` text of a pupil who left keeps the name of a class of the past.
    className: student?.class?.name ?? null,
    title: invoice.title,
    amount: invoice.amount.toNumber(),
    paidAmount: paidAmount.toNumber(),
    balance: balance.toNumber(),
    currency: invoice.currency,
    status,
    isOverdue,
    dueDate: invoice.dueDate,
    paidAt: invoice.paidAt,
    notes: invoice.notes,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
    items: invoice.items.map(toItemResponse),
    payments: invoice.payments.map(toPaymentResponse),
  };
}

function toItemResponse(item: InvoiceItem): InvoiceItemResponseDto {
  return {
    id: item.id,
    invoiceId: item.invoiceId,
    label: item.label,
    quantity: item.quantity,
    unitPrice: item.unitPrice.toNumber(),
    amount: item.amount.toNumber(),
  };
}

function toPaymentResponse(payment: Payment): PaymentResponseDto {
  return {
    id: payment.id,
    invoiceId: payment.invoiceId,
    amount: payment.amount.toNumber(),
    method: payment.method,
    reference: payment.reference,
    notes: payment.notes,
    paidAt: payment.paidAt,
  };
}
