import type { InvoiceItem, Payment, Prisma } from '@prisma/client';

import { namesOf } from '../common/people/names-of';
import type {
  InvoiceItemResponseDto,
  InvoiceResponseDto,
  PaymentResponseDto,
} from './dto/billing.dto';
import { invoiceStateOf } from './invoice-state';

/** What every answer about an invoice is made from. */
export const INVOICE_DETAIL = {
  items: true,
  payments: {
    orderBy: [{ paidAt: 'asc' }, { recordedAt: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
  },
  student: { select: { firstName: true, lastName: true, class: { select: { name: true } } } },
} satisfies Prisma.InvoiceInclude;

export type InvoiceWithDetail = Prisma.InvoiceGetPayload<{ include: typeof INVOICE_DETAIL }>;

export const studentNameOf = ({ student }: Pick<InvoiceWithDetail, 'student'>): string | null =>
  student && `${student.firstName} ${student.lastName}`.trim();

/**
 * What it bills, on its page as on paper. The first invoices were kept without any line: their
 * title says what they are for, and stands for the only one. Nothing is written back.
 */
export function linesOf(invoice: Pick<InvoiceWithDetail, 'id' | 'title' | 'amount' | 'items'>) {
  const { id, title, amount, items } = invoice;
  if (items.length > 0) return items;
  return [{ id, invoiceId: id, label: title, quantity: 1, unitPrice: amount, amount }];
}

/** An invoice as every screen reads it: amounts are numbers, to the millime. */
export function toInvoiceResponse(invoice: InvoiceWithDetail, today: string): InvoiceResponseDto {
  const { status, paidAmount, balance, isOverdue } = invoiceStateOf(invoice, today);
  return {
    id: invoice.id,
    tenantId: invoice.tenantId,
    number: invoice.number,
    studentId: invoice.studentId,
    studentName: studentNameOf(invoice),
    // The `classroom` text of a pupil who left keeps the name of a class of the past.
    className: invoice.student?.class?.name ?? null,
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
    items: linesOf(invoice).map(toItemResponse),
    payments: invoice.payments.map(toPaymentResponse),
  };
}

/**
 * One invoice as the direction opens it: who recorded each payment, what they noted,
 * and which cash went into a till. A list, and the page of a parent, do without them.
 */
export async function toInvoiceDetail(
  db: Pick<Prisma.TransactionClient, 'user'>,
  invoice: InvoiceWithDetail,
  today: string,
): Promise<InvoiceResponseDto> {
  const recorders = await namesOf(
    db,
    invoice.tenantId,
    invoice.payments.map(({ recordedById }) => recordedById),
  );
  return {
    ...toInvoiceResponse(invoice, today),
    payments: invoice.payments.map((payment) => ({
      ...toPaymentResponse(payment),
      notes: payment.notes,
      recordedByName: recorders.get(payment.recordedById ?? '') ?? null,
      isInTill: payment.cashSessionId !== null,
    })),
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
    paidAt: payment.paidAt,
  };
}
