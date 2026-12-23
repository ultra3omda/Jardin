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
import { addDays, addMonths, instantAt, lastDueDay, weekdayOf } from '../demo-clock';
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

const SUNDAY = 7;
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
      defaultAmount: totalOf(plan),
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
const paidOn = (bills: Bill[]): Prisma.Decimal =>
  bills.reduce((sum, { payment }) => sum.add(payment?.amount ?? 0), new Prisma.Decimal(0));

const labelOf = ({ number }: Bill): string => `Tranche ${number}`;

function billsOf(school: DemoSchool, plan: FeePlan, pupil: DemoPupil): Bill[] {
  const { today } = school.clock;
  return Array.from({ length: INSTALMENTS }, (_, i) => {
    const number = i + 1;
    const key = `${plan.key}_${pupil.key}_${number}`;
    const dueDay = addMonths(lastDueDay(today), number - LAST_DUE);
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
      billedAt: instantAt(addMonths(dueDay, -1), BILLED_AT),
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
  return {
    amount,
    method: isCheque ? 'cheque' : 'bank_transfer',
    reference: `${isCheque ? 'Chèque' : 'Virement'} ${draw(`${about} number`, 1000, 9999)}`,
    paidAt: instantAt(weekdayOf(day) === SUNDAY ? addDays(day, -1) : day, PAID_AT),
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
  const invoiced = bills.flatMap(({ invoiceId, ...bill }) =>
    invoiceId ? [{ invoiceId, bill: { ...bill, invoiceId } }] : [],
  );
  return {
    Invoice: invoiced.map(({ invoiceId, bill }) => ({
      id: invoiceId,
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
      payment ? [{ id: school.rowId('paid', invoiceId), invoiceId, ...payment }] : [],
    ),
  };
}
