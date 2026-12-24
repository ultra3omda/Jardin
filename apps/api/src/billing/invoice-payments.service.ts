import { isoDateIn } from '@ecole-saas/shared';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import {
  CashMovementKind,
  CashSessionStatus,
  InvoiceStatus,
  type Payment,
  Prisma,
} from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf, todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { addTillLine, takeOpenTill } from '../cash-register/till';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { InvoiceResponseDto } from './dto/billing.dto';
import type { RecordPaymentDto, ReversePaymentDto } from './dto/payment.dto';
import { syncInstallmentsWithInvoice } from './fees/installment-ledger';
import { lockInvoice } from './invoice-lock';
import {
  INVOICE_DETAIL,
  type InvoiceWithDetail,
  studentNameOf,
  toInvoiceDetail,
} from './invoice-response';
import { settlementOf } from './invoice-state';
import { assertCanReceive, assertHasReference, paymentTime } from './payment-rules';

/** What is received on the invoices of families, and the mistakes made while entering it. */
@Injectable()
export class InvoicePaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Records money received on an invoice. Cash also enters the till that is open. */
  async record(
    user: AuthenticatedUser,
    invoiceId: string,
    dto: RecordPaymentDto,
    meta: RequestMeta,
  ): Promise<InvoiceResponseDto> {
    const tenantId = schoolOf(user);
    assertHasReference(dto);
    const timeZone = await timeZoneOf(this.prisma, tenantId);
    const paidAt = paymentTime(timeZone, dto.paidOn);

    const settled = await this.prisma.$transaction(async (tx) => {
      const invoice = await lockInvoice(tx, tenantId, invoiceId);
      assertCanReceive(invoice, dto, isoDateIn(timeZone));
      const payment = await receive(tx, invoice, { ...dto, paidAt, receivedBy: user.id });
      await this.audit.record(
        {
          action: 'payment.recorded',
          resource: 'payment',
          metadata: factsOf(invoice, payment, timeZone),
        },
        user,
        meta,
        tx,
      );
      return settle(tx, invoice, [...invoice.payments, payment]);
    });
    return this.describe(settled);
  }

  /** Undoes a payment entered by mistake. The invoice, its instalments and the till follow. */
  async reverse(
    user: AuthenticatedUser,
    invoiceId: string,
    paymentId: string,
    { reason }: ReversePaymentDto,
    meta: RequestMeta,
  ): Promise<InvoiceResponseDto> {
    const tenantId = schoolOf(user);
    const timeZone = await timeZoneOf(this.prisma, tenantId);

    const reopened = await this.prisma.$transaction(async (tx) => {
      const invoice = await lockInvoice(tx, tenantId, invoiceId);
      const payment = invoice.payments.find(({ id }) => id === paymentId);
      if (!payment) {
        throw new NotFoundException({
          code: 'PAYMENT_NOT_FOUND',
          message: 'Ce paiement est introuvable. Il a peut-être déjà été annulé.',
        });
      }
      await takeOutOfTill(tx, invoice, payment, user.id);
      await tx.payment.delete({ where: { id: payment.id } });
      await this.audit.record(
        {
          action: 'payment.reversed',
          resource: 'payment',
          metadata: {
            ...factsOf(invoice, payment, timeZone),
            recordedById: payment.recordedById,
            reason: reason.trim(),
          },
        },
        user,
        meta,
        tx,
      );
      return settle(
        tx,
        invoice,
        invoice.payments.filter((other) => other !== payment),
      );
    });
    return this.describe(reopened);
  }

  private async describe(invoice: InvoiceWithDetail): Promise<InvoiceResponseDto> {
    return toInvoiceDetail(this.prisma, invoice, await todayAt(this.prisma, invoice.tenantId));
  }
}

interface Received extends Pick<RecordPaymentDto, 'amount' | 'method' | 'reference' | 'notes'> {
  paidAt: Date;
  receivedBy: string;
}

/** Writes what is received. Cash also enters the till that is open, with its line. */
async function receive(
  tx: Prisma.TransactionClient,
  invoice: InvoiceWithDetail,
  { amount, method, reference, notes, paidAt, receivedBy }: Received,
): Promise<Payment> {
  const { id: invoiceId, tenantId } = invoice;
  const till = method === 'cash' ? await takeOpenTill(tx, tenantId) : null;
  const payment = await tx.payment.create({
    data: {
      id: createId(),
      invoiceId,
      amount,
      method,
      reference,
      notes,
      paidAt,
      recordedById: receivedBy,
      recordedAt: new Date(),
      cashSessionId: till?.id ?? null,
    },
  });
  if (till) {
    await addTillLine(tx, {
      tenantId,
      sessionId: till.id,
      kind: CashMovementKind.INCOME,
      amount,
      label: `Paiement de la facture ${namedInTill(invoice)}`,
      createdById: receivedBy,
      paymentId: payment.id,
    });
  }
  return payment;
}

/**
 * Cash that sits in the till that is open leaves it with its line. A till that
 * was counted and closed is not touched: the money goes out of today's.
 */
async function takeOutOfTill(
  tx: Prisma.TransactionClient,
  invoice: InvoiceWithDetail,
  { id: paymentId, amount, cashSessionId }: Payment,
  userId: string,
): Promise<void> {
  if (!cashSessionId) return;
  const { tenantId } = invoice;
  const today = await takeOpenTill(tx, tenantId);
  const own = await tx.cashRegisterSession.findFirst({ where: { id: cashSessionId, tenantId } });
  if (own?.status === CashSessionStatus.OPEN) {
    await tx.cashMovement.deleteMany({ where: { tenantId, sessionId: own.id, paymentId } });
    return;
  }
  if (!today) {
    throw new ConflictException({
      code: 'NO_OPEN_TILL',
      message:
        'Ces espèces sont dans une caisse déjà clôturée. Ouvrez une caisse : elles en sortiront.',
    });
  }
  await addTillLine(tx, {
    tenantId,
    sessionId: today.id,
    kind: CashMovementKind.EXPENSE,
    amount,
    label: `Paiement annulé de la facture ${namedInTill(invoice)}`,
    createdById: userId,
    paymentId,
  });
}

/** Writes what its payments make of an invoice, and of the instalments it was made from. */
async function settle(
  tx: Prisma.TransactionClient,
  { id, tenantId, amount, status: stored }: InvoiceWithDetail,
  payments: readonly Payment[],
): Promise<InvoiceWithDetail> {
  // Money can still be there on an invoice that was cancelled in the past: it stays cancelled.
  if (stored === InvoiceStatus.CANCELLED) {
    return tx.invoice.findUniqueOrThrow({ where: { id }, include: INVOICE_DETAIL });
  }
  const { status, paidAt } = settlementOf(amount, payments);
  await syncInstallmentsWithInvoice(tx, {
    tenantId,
    invoiceId: id,
    state: status === InvoiceStatus.PAID ? 'PAID' : 'OPEN',
  });
  return tx.invoice.update({ where: { id }, data: { status, paidAt }, include: INVOICE_DETAIL });
}

/** How a line of the till names an invoice: the two things people look for. */
function namedInTill(invoice: InvoiceWithDetail): string {
  const name = studentNameOf(invoice);
  return [invoice.number ?? invoice.title, name && `(${name})`].filter(Boolean).join(' ');
}

/** What the journal keeps of a payment: enough to enter it again. */
function factsOf(
  { id: invoiceId, number: invoiceNumber, studentId }: InvoiceWithDetail,
  { id: paymentId, amount, method, reference, paidAt, cashSessionId }: Payment,
  timeZone: string,
): Prisma.InputJsonObject {
  return {
    invoiceId,
    invoiceNumber,
    studentId,
    paymentId,
    amount: amount.toNumber(),
    method,
    reference,
    paidOn: isoDateIn(timeZone, paidAt),
    cashSessionId,
  };
}
