/** What families owe, what they were billed for, and what they have paid. */
import {
  InstallmentStatus,
  InvoiceStatus,
  Prisma,
  type FeeCategory,
  type FeeRecurrence,
} from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { deriveAssignmentStatus } from '../../../src/billing/fees/fee-installment.util';
import { invoiceNumber } from '../../../src/billing/invoice-number';
import { addDays, addMonths, instantAt, lastDueDay, openDay } from '../demo-clock';
import { pupilNamed, type DemoPupil, type DemoSchool } from '../demo-school';
import { draw } from '../draw';
import type { RowOf, SchoolRows } from '../school-rows';
import { tillDay, tillId } from './till';

export interface FeePlan {
  key: string;
  name: string;
  category: FeeCategory;
  recurrence: FeeRecurrence;
  /** What each instalment pays for. */
  line: { label: string; quantity: number; unitPrice: string };
  /** The children it is for; all of them when nobody is named. */
  payers?: string[];
  /** Children for whom nothing is paid from that instalment on: 1 is the first. */
  unpaidFrom?: Record<string, number>;
  /** Children whose last instalment was paid at the till, in that session, whole or in part. */
  inCash?: Record<string, { session: number; at: string; part?: string }>;
}

/** The first instalment is behind, the second was due a few days ago, the third is to come. */
const INSTALMENTS = 3;
const LAST_DUE = 2;

const BILLED_AT = '09:00';
const PAID_AT = '09:30';
const MOST_DAYS_IN_ADVANCE = 6;

type Settlement = Omit<RowOf<'Payment'>, 'id' | 'invoiceId' | 'amount'> & {
  amount: Prisma.Decimal;
};

/** One instalment of one child, from what it costs to what was paid. */
interface Bill {
  key: string;
  plan: FeePlan;
  pupil: DemoPupil;
  /** 1 to 3. */
  number: number;
  dueDay: string;
  billedOn: string;
  billedAt: Date;
  amount: Prisma.Decimal;
  payment: Settlement | null;
  status: InvoiceStatus;
  /** Null as long as the director has not billed it. */
  invoiceId: string | null;
}

export function feeRows(school: DemoSchool, plans: FeePlan[]): SchoolRows {
  const files = plans.flatMap((plan) => {
    const payers = plan.payers?.map((name) => pupilNamed(school, name)) ?? school.pupils;
    return payers.map((pupil) => ({ plan, pupil, bills: billsOf(school, plan, pupil) }));
  });
  const bills = files.flatMap((file) => file.bills);
  return {
    FeeType: plans.map((plan) => ({
      id: feeId(school, plan),
      name: plan.name,
      category: plan.category,
      recurrence: plan.recurrence,
      defaultAmount: priceOf(plan),
      schoolYear: school.clock.schoolYear,
    })),
    FeeAssignment: files.map(({ plan, pupil, bills: owed }) => ({
      id: assignmentId(school, plan, pupil),
      studentId: pupil.id,
      feeTypeId: feeId(school, plan),
      schoolYear: school.clock.schoolYear,
      totalAmount: totalOf(plan),
      status: deriveAssignmentStatus(Number(totalOf(plan)), Number(paidOn(owed))),
      createdAt: owed[0].billedAt,
    })),
    FeeInstallment: bills.map((bill) => instalmentRow(school, bill)),
    ...invoiceRows(school, bills),
  };
}

const feeId = (school: DemoSchool, { key }: FeePlan): string => school.rowId('fee', key);
const assignmentId = (school: DemoSchool, plan: FeePlan, pupil: DemoPupil): string =>
  school.rowId('fees', plan.key, pupil.key);

const amountOf = ({ line }: FeePlan): Prisma.Decimal =>
  new Prisma.Decimal(line.unitPrice).mul(line.quantity);
const totalOf = (plan: FeePlan): Prisma.Decimal => amountOf(plan).mul(INSTALMENTS);
/** What the list of fees shows: the price of a month for a monthly fee, else the whole fee. */
const priceOf = (plan: FeePlan): Prisma.Decimal =>
  plan.recurrence === 'MONTHLY' ? amountOf(plan) : totalOf(plan);
const paidOn = (bills: Bill[]): Prisma.Decimal =>
  bills.reduce((sum, { payment }) => sum.add(payment?.amount ?? 0), new Prisma.Decimal(0));

const labelOf = ({ number }: Bill): string => `Tranche ${number}`;

function billsOf(school: DemoSchool, plan: FeePlan, pupil: DemoPupil): Bill[] {
  const { today } = school.clock;
  return Array.from({ length: INSTALMENTS }, (_, i) => {
    const number = i + 1;
    const key = `${plan.key}_${pupil.key}_${number}`;
    const dueDay = addMonths(lastDueDay(today), number - LAST_DUE);
    const billedOn = addMonths(dueDay, -1);
    const amount = amountOf(plan);
    const payment = settlementOf(school, plan, pupil, number, dueDay);
    // What is to come is billed to the demo parent; the director still has the others to bill.
    const isBilled = number <= LAST_DUE || school.children.includes(pupil);
    return {
      key,
      plan,
      pupil,
      number,
      dueDay,
      billedOn,
      billedAt: instantAt(billedOn, BILLED_AT),
      amount,
      payment,
      status: statusOf(amount, payment, dueDay < today),
      invoiceId: isBilled ? school.rowId('invoice', key) : null,
    };
  });
}

function settlementOf(
  school: DemoSchool,
  { key, inCash, unpaidFrom, line }: FeePlan,
  pupil: DemoPupil,
  number: number,
  dueDay: string,
): Settlement | null {
  if (number > LAST_DUE || number >= (unpaidFrom?.[pupil.fullName] ?? INSTALMENTS)) return null;
  const amount = new Prisma.Decimal(line.unitPrice).mul(line.quantity);

  const atTheTill = number === LAST_DUE ? inCash?.[pupil.fullName] : undefined;
  if (atTheTill) {
    const { session, at, part } = atTheTill;
    return {
      amount: part ? new Prisma.Decimal(part) : amount,
      method: 'cash',
      paidAt: instantAt(tillDay(school, session), at),
      cashSessionId: tillId(school, session),
    };
  }

  const about = `${key} ${pupil.key} ${number}`;
  const day = addDays(dueDay, -draw(`${about} paid before`, 0, MOST_DAYS_IN_ADVANCE));
  const isCheque = draw(`${about} by cheque`, 0, 1) === 1;
  const reference = draw(`${about} number`, 1000, 9999);
  return {
    amount,
    method: isCheque ? 'cheque' : 'bank_transfer',
    reference: isCheque ? `000${reference}` : `VIR-${reference}`,
    paidAt: instantAt(openDay(day, -1), PAID_AT),
  };
}

function statusOf(amount: Prisma.Decimal, paid: Settlement | null, isOver: boolean): InvoiceStatus {
  if (!paid) return isOver ? InvoiceStatus.OVERDUE : InvoiceStatus.PENDING;
  return paid.amount.gte(amount) ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;
}

/** An instalment paid in part is still owed. */
const INSTALMENT_STATUS: Partial<Record<InvoiceStatus, InstallmentStatus>> = {
  [InvoiceStatus.PAID]: InstallmentStatus.PAID,
  [InvoiceStatus.PARTIAL]: InstallmentStatus.OVERDUE,
  [InvoiceStatus.OVERDUE]: InstallmentStatus.OVERDUE,
};

function instalmentRow(school: DemoSchool, bill: Bill): RowOf<'FeeInstallment'> {
  return {
    id: school.rowId('instalment', bill.key),
    assignmentId: assignmentId(school, bill.plan, bill.pupil),
    label: labelOf(bill),
    dueDate: toDateColumn(bill.dueDay),
    amount: bill.amount,
    invoiceId: bill.invoiceId,
    status: INSTALMENT_STATUS[bill.status] ?? InstallmentStatus.PENDING,
    createdAt: bill.billedAt,
  };
}

function invoiceRows(school: DemoSchool, bills: Bill[]): SchoolRows {
  const invoiced = bills
    .flatMap(({ invoiceId, ...bill }) =>
      invoiceId ? [{ invoiceId, bill: { ...bill, invoiceId } }] : [],
    )
    .sort((a, b) => a.bill.billedOn.localeCompare(b.bill.billedOn));
  const { numbers, counters } = numbersFor(invoiced.map(({ bill }) => bill.billedOn));
  return {
    InvoiceCounter: counters,
    Invoice: invoiced.map(({ invoiceId, bill }, i) => ({
      id: invoiceId,
      number: numbers[i],
      studentId: bill.pupil.id,
      feeTypeId: feeId(school, bill.plan),
      title: `${bill.plan.name} — ${labelOf(bill)}`,
      amount: bill.amount,
      status: bill.status,
      dueDate: toDateColumn(bill.dueDay),
      paidAt: bill.status === InvoiceStatus.PAID ? bill.payment?.paidAt : null,
      createdAt: bill.billedAt,
    })),
    InvoiceItem: invoiced.map(({ invoiceId, bill }) => ({
      id: school.rowId('line', invoiceId),
      invoiceId,
      ...bill.plan.line,
      amount: bill.amount,
    })),
    Payment: invoiced.flatMap(({ invoiceId, bill: { payment } }) =>
      payment
        ? [
            {
              id: school.rowId('paid', invoiceId),
              invoiceId,
              ...payment,
              recordedById: school.accountId('admin'),
              recordedAt: payment.paidAt,
            },
          ]
        : [],
    ),
  };
}

/** The numbers of the invoices made on these days, as a school gives them: from 1 each year. */
function numbersFor(days: string[]): { numbers: string[]; counters: RowOf<'InvoiceCounter'>[] } {
  const last = new Map<number, number>();
  const numbers = days.map((day) => {
    const year = Number(day.slice(0, 4));
    const rank = (last.get(year) ?? 0) + 1;
    last.set(year, rank);
    return invoiceNumber(year, rank);
  });
  return { numbers, counters: [...last].map(([year, lastNumber]) => ({ year, lastNumber })) };
}
