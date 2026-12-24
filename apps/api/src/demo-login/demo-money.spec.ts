import { describe, expect, it } from 'vitest';

import type { RowOf } from '../../prisma/demo/school-rows';
import { demoSchoolOn, PRICE_PER_PUPIL, SOME_DAYS } from '../../test/support/demo-rows';
import { deriveAssignmentStatus, splitAmount } from '../billing/fees/fee-installment.util';
import { invoiceNumber } from '../billing/invoice-number';
import { computeExpected, computeVariance } from '../cash-register/cash-register.util';
import { DEMO_SCHOOL_SLUGS } from './demo-login.tenants';

type Amount = { toString(): string } | null | undefined;

const MILLIMES = 1000;
const inMillimes = (amount: Amount): number => Math.round(Number(amount ?? 0) * MILLIMES);
const sumOf = (rows: { amount: Amount }[]): number =>
  rows.reduce((sum, { amount }) => sum + inMillimes(amount), 0);
const dayOf = (date: Date | string): string => new Date(date).toISOString().slice(0, 10);

type Written = ReturnType<typeof demoSchoolOn>;

const paymentsOf = ({ of }: Written, invoice: RowOf<'Invoice'>): RowOf<'Payment'>[] =>
  of('Payment').filter(({ invoiceId }) => invoiceId === invoice.id);

/** What the status of an invoice must be, from its payments and its last day. */
function statusOf(written: Written, invoice: RowOf<'Invoice'>): string {
  const paid = sumOf(paymentsOf(written, invoice));
  if (paid >= inMillimes(invoice.amount)) return 'PAID';
  if (paid > 0) return 'PARTIAL';
  return dayOf(invoice.dueDate) < written.school.clock.today ? 'OVERDUE' : 'PENDING';
}

describe.each(DEMO_SCHOOL_SLUGS)('The invoices of %s', (slug) => {
  it('add up, and say of themselves what their payments say', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      for (const invoice of written.of('Invoice')) {
        const about = `${invoice.id} on ${day}`;
        const lines = written.of('InvoiceItem').filter(({ invoiceId }) => invoiceId === invoice.id);
        expect(sumOf(lines), about).toBe(inMillimes(invoice.amount));
        for (const { quantity, unitPrice, amount } of lines) {
          expect((quantity ?? 1) * inMillimes(unitPrice), about).toBe(inMillimes(amount));
        }
        expect(invoice.status, about).toBe(statusOf(written, invoice));
        expect(invoice.paidAt != null, about).toBe(invoice.status === 'PAID');
      }
    }
  });

  it('are numbered in the order they were made, from 1 each year', () => {
    for (const day of SOME_DAYS) {
      const { of } = demoSchoolOn(slug, day);
      const counters = of('InvoiceCounter');

      const made = [...of('Invoice')].sort(
        (a, b) => Number(a.createdAt as Date) - Number(b.createdAt as Date),
      );
      expect(made.map(({ number }) => number)).toEqual(
        counters.flatMap(({ year, lastNumber }) =>
          Array.from({ length: lastNumber }, (_, i) => invoiceNumber(year, i + 1)),
        ),
      );
      for (const { createdAt, number } of made) {
        expect(dayOf(createdAt as Date).slice(0, 4)).toBe(number?.slice(0, 4));
      }
    }
  });

  it('say who recorded each payment, and when', () => {
    const { of, school } = demoSchoolOn(slug, '2026-12-23');

    for (const { recordedById, recordedAt, paidAt } of of('Payment')) {
      expect(recordedById).toBe(school.accountId('admin'));
      expect(recordedAt).toEqual(paidAt);
    }
  });

  // The pages and the receipts already say "cheque number" before it.
  it('give a cheque by its number alone, as the expenses do', () => {
    const { of } = demoSchoolOn(slug, '2026-12-23');

    const paid = [...of('Payment'), ...of('Expense')];
    const cheques = paid.filter(({ method }) => method === 'cheque');
    expect(cheques.length).toBeGreaterThan(1);
    for (const { reference } of cheques) expect(reference).toMatch(/^\d{7}$/);
  });

  it('follow the instalments of the fees, which add up to what the family owes', () => {
    const written = demoSchoolOn(slug, '2026-12-23');
    const invoices = new Map(written.of('Invoice').map((invoice) => [invoice.id, invoice]));

    for (const assignment of written.of('FeeAssignment')) {
      const parts = written
        .of('FeeInstallment')
        .filter(({ assignmentId }) => assignmentId === assignment.id);
      expect(parts.map(({ amount }) => Number(amount))).toEqual(
        splitAmount(
          Number(assignment.totalAmount) - Number(assignment.advanceAmount ?? 0),
          parts.length,
        ),
      );

      let paid = inMillimes(assignment.advanceAmount as Amount);
      for (const { invoiceId, amount, dueDate, status } of parts) {
        const invoice = invoiceId ? invoices.get(invoiceId) : undefined;
        const isLate = dayOf(dueDate) < written.school.clock.today;
        if (isLate) expect(invoice, `${assignment.id} owes ${dayOf(dueDate)}`).toBeDefined();
        const isPaid = invoice?.status === 'PAID';
        expect(status).toBe(isPaid ? 'PAID' : isLate ? 'OVERDUE' : 'PENDING');
        if (!invoice) continue;
        expect(inMillimes(invoice.amount)).toBe(inMillimes(amount));
        expect(dayOf(invoice.dueDate)).toBe(dayOf(dueDate));
        expect(invoice.studentId).toBe(assignment.studentId);
        paid += sumOf(paymentsOf(written, invoice));
      }
      expect(assignment.status).toBe(
        deriveAssignmentStatus(inMillimes(assignment.totalAmount), paid),
      );
    }
  });

  it('ask for the price of the list of fees, by the month for a monthly fee', () => {
    const written = demoSchoolOn(slug, '2026-12-23');

    for (const { id, name, recurrence, defaultAmount } of written.of('FeeType')) {
      const owed = written.of('FeeAssignment').filter(({ feeTypeId }) => feeTypeId === id);
      const months = recurrence === 'MONTHLY' ? 3 : 1;
      expect(owed.length, name).toBeGreaterThan(0);
      for (const { totalAmount } of owed) {
        expect(inMillimes(totalAmount as Amount), name).toBe(
          inMillimes(defaultAmount as Amount) * months,
        );
      }
    }
  });

  it('show the demo parent one paid, one late and one to come, whatever the day', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      const [eldest] = written.school.children;

      const statuses = written
        .of('Invoice')
        .filter(({ studentId }) => studentId === eldest.id)
        .map(({ status }) => status);
      expect(statuses, day).toEqual(expect.arrayContaining(['PAID', 'OVERDUE', 'PENDING']));
      const late = written.of('FeeInstallment').filter(({ status }) => status === 'OVERDUE');
      expect(late.length, day).toBeGreaterThan(1);
    }
  });
});

describe.each(DEMO_SCHOOL_SLUGS)('The till of %s', (slug) => {
  const written = demoSchoolOn(slug, '2026-12-23');
  const { of } = written;
  const movementsOf = (sessionId: string) =>
    of('CashMovement').filter((movement) => movement.sessionId === sessionId);

  it('is open with the movements of the last school day, and was counted before', () => {
    const sessions = of('CashRegisterSession');
    const open = sessions.filter(({ status }) => (status ?? 'OPEN') === 'OPEN');
    const closed = sessions.filter(({ status }) => status === 'CLOSED');

    expect(open).toHaveLength(1);
    expect(movementsOf(open[0].id)).toHaveLength(5);
    expect(closed.length).toBeGreaterThan(0);
    for (const session of closed) {
      const expected = computeExpected(
        Number(session.openingFloat),
        movementsOf(session.id).map(({ kind, amount }) => ({ kind, amount: Number(amount) })),
      );
      expect(Number(session.expectedAmount)).toBe(expected);
      expect(Number(session.variance)).toBe(
        computeVariance(expected, Number(session.countedAmount)),
      );
      expect(new Date(session.closedAt as Date) < new Date(open[0].openedAt as Date)).toBe(true);
    }
  });

  it('holds every payment and every expense in cash, and no other', () => {
    const inCash = [
      ...of('Payment').filter(({ method }) => method === 'cash'),
      ...of('Expense').filter(({ method }) => method === 'cash'),
    ].map(({ id, amount }) => `${id} ${inMillimes(amount)}`);
    const moved = of('CashMovement')
      .filter(({ paymentId, expenseId }) => paymentId ?? expenseId)
      .map(({ paymentId, expenseId, amount }) => `${paymentId ?? expenseId} ${inMillimes(amount)}`);

    expect(inCash.length).toBeGreaterThan(0);
    expect(moved.sort()).toEqual(inCash.sort());
    for (const { id, cashSessionId } of of('Payment')) {
      const movement = of('CashMovement').find(({ paymentId }) => paymentId === id);
      expect(movement?.sessionId ?? null).toBe(cashSessionId ?? null);
    }
  });

  it('names the invoice and the child of each payment', () => {
    const received = of('CashMovement').filter(({ paymentId }) => paymentId);

    expect(received.length).toBeGreaterThan(0);
    for (const { paymentId, label } of received) {
      const payment = of('Payment').find(({ id }) => id === paymentId);
      const invoice = of('Invoice').find(({ id }) => id === payment?.invoiceId);
      const child = written.school.pupils.find(({ id }) => id === invoice?.studentId);
      expect(label).toBe(`Paiement de la facture ${invoice?.number} (${child?.fullName})`);
    }
  });

  it('moves money only while the session is open', () => {
    for (const day of SOME_DAYS) {
      const { of: rowsOf } = demoSchoolOn(slug, day);
      const sessions = new Map(rowsOf('CashRegisterSession').map((row) => [row.id, row]));
      for (const { sessionId, createdAt, label } of rowsOf('CashMovement')) {
        const session = sessions.get(sessionId);
        const at = new Date(createdAt as Date);
        expect(at > new Date(session?.openedAt as Date), `${label} on ${day}`).toBe(true);
        if (session?.closedAt) expect(at < new Date(session.closedAt)).toBe(true);
      }
    }
  });
});

describe.each(DEMO_SCHOOL_SLUGS)('The subscription of %s', (slug) => {
  it('runs, and was paid for the pupils the school has', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn(slug, day);
      const [subscription, ...others] = of('TenantSubscription');
      const [payment] = of('PaymentTransaction');

      expect(others).toEqual([]);
      expect(subscription.status).toBe('ACTIVE');
      expect(new Date(subscription.currentPeriodStart as Date) < school.clock.now, day).toBe(true);
      expect(new Date(subscription.currentPeriodEnd as Date) > school.clock.now, day).toBe(true);
      expect(payment).toMatchObject({ status: 'PAID', subscriptionId: subscription.id });
      expect(Number(payment.amount)).toBe(PRICE_PER_PUPIL * school.pupils.length);
      expect(payment.orderNumber).toMatch(/^SUB[0-9a-z]{24}$/);
    }
  });
});
