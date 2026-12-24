/** The till of the school, what it bought and from whom. */
import { Prisma, type CashMovementKind } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { computeExpected, computeVariance } from '../../../src/cash-register/cash-register.util';
import { instantAt } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';
import { phoneNumber } from './people';

interface SessionPlan {
  key: string;
  /** School days ago. */
  daysAgo: number;
  /** What moved besides the invoices and the expenses. */
  others: { kind: CashMovementKind; label: string; amount: string; at: string }[];
  /** What was found in the till in the evening, compared with what it should have held. */
  count?: { gap: string; notes?: string };
}

/** The first one is still open since the last school day; the others were counted. */
const SESSIONS: SessionPlan[] = [
  {
    key: 'open',
    daysAgo: 1,
    others: [{ kind: 'INCOME', label: 'Vente de deux tabliers', amount: '36.000', at: '11:20' }],
  },
  {
    key: 'exact',
    daysAgo: 2,
    others: [{ kind: 'INCOME', label: 'Photocopies', amount: '6.500', at: '10:15' }],
    count: { gap: '0' },
  },
  {
    key: 'short',
    daysAgo: 4,
    others: [{ kind: 'EXPENSE', label: 'Timbres-poste', amount: '8.000', at: '12:05' }],
    count: { gap: '-1.500', notes: 'Manque 1,500 DT : erreur en rendant la monnaie.' },
  },
];

const OPENING_FLOAT = new Prisma.Decimal('100.000');
const OPENED_AT = '07:45';
const CLOSED_AT = '16:30';

const SUPPLIERS = [
  { key: 'paper', name: 'Papeterie Errahma', notes: 'Livre le jeudi matin.' },
  { key: 'garden', name: 'Primeurs du Golfe', notes: 'Fruits et légumes de la cantine.' },
];
const FIRST_SUPPLIER_LINE = 400;

interface ExpensePlan {
  key: string;
  supplier?: string;
  category: string;
  amount: string;
  reference?: string;
  /** Paid from the till, in that session, or by cheque or transfer some school days ago. */
  paid: { session: number; at: string } | { by: 'cheque' | 'bank_transfer'; daysAgo: number };
}

const EXPENSES: ExpensePlan[] = [
  {
    key: 'paper',
    supplier: 'paper',
    category: 'Fournitures',
    amount: '84.600',
    reference: 'Facture 118',
    paid: { session: 0, at: '10:40' },
  },
  {
    key: 'vegetables',
    supplier: 'garden',
    category: 'Cantine',
    amount: '142.300',
    reference: 'Chèque 0452',
    paid: { by: 'cheque', daysAgo: 3 },
  },
  {
    key: 'lock',
    category: 'Entretien',
    amount: '55.000',
    paid: { session: 2, at: '14:30' },
  },
  {
    key: 'electricity',
    category: 'Électricité',
    amount: '318.750',
    reference: 'Virement 1207',
    paid: { by: 'bank_transfer', daysAgo: 8 },
  },
];

const dayAgo = ({ clock }: DemoSchool, daysAgo: number): string => clock.pastDays[daysAgo - 1];

/** The day of a session of the till. */
export const tillDay = (school: DemoSchool, session: number): string =>
  dayAgo(school, SESSIONS[session].daysAgo);
export const tillId = (school: DemoSchool, session: number): string =>
  school.rowId('till', SESSIONS[session].key);

/** The payments are those of the invoices: the ones in cash went through the till. */
export function tillRows(
  school: DemoSchool,
  { Invoice: invoices = [], Payment: paid = [] }: SchoolRows,
): SchoolRows {
  const payments = paid.map((payment) => ({
    ...payment,
    label: `Paiement de la facture ${nameInTill(school, invoices, payment.invoiceId)}`,
  }));
  const sessions = SESSIONS.map((plan, i) => ({
    plan,
    day: tillDay(school, i),
    movements: movementsOf(school, i, payments),
  }));
  return {
    Supplier: SUPPLIERS.map(({ key, name, notes }, i) => ({
      id: school.rowId('supplier', key),
      name,
      notes,
      phone: phoneNumber(FIRST_SUPPLIER_LINE + i),
      email: `${key}@fournisseur.example`,
    })),
    Expense: EXPENSES.map((expense) => expenseRow(school, expense)),
    CashRegisterSession: sessions.map(({ plan, day, movements }) => ({
      id: school.rowId('till', plan.key),
      openedById: cashierId(school),
      openedAt: instantAt(day, OPENED_AT),
      openingFloat: OPENING_FLOAT,
      ...(plan.count ? countOf(school, plan.count, day, movements) : {}),
    })),
    CashMovement: sessions.flatMap(({ movements }) => movements),
  };
}

/** By its number and its pupil, as the school names an invoice in its till. */
function nameInTill(school: DemoSchool, invoices: RowOf<'Invoice'>[], invoiceId: string): string {
  const invoice = invoices.find(({ id }) => id === invoiceId);
  const pupil = school.pupils.find(({ id }) => id === invoice?.studentId);
  return `${invoice?.number} (${pupil?.fullName})`;
}

const cashierId = (school: DemoSchool): string => school.accountId('staff');
const expenseId = (school: DemoSchool, { key }: ExpensePlan): string =>
  school.rowId('expense', key);

function expenseRow(school: DemoSchool, expense: ExpensePlan): RowOf<'Expense'> {
  const { supplier, category, amount, reference, paid } = expense;
  const isCash = 'session' in paid;
  return {
    id: expenseId(school, expense),
    supplierId: supplier ? school.rowId('supplier', supplier) : null,
    category,
    amount: new Prisma.Decimal(amount),
    paidAt: toDateColumn(isCash ? tillDay(school, paid.session) : dayAgo(school, paid.daysAgo)),
    method: isCash ? 'cash' : paid.by,
    reference,
    recordedById: cashierId(school),
  };
}

function movementsOf(
  school: DemoSchool,
  session: number,
  payments: (RowOf<'Payment'> & { label: string })[],
): RowOf<'CashMovement'>[] {
  const sessionId = tillId(school, session);
  const day = tillDay(school, session);
  const createdById = cashierId(school);
  const received = payments
    .filter(({ cashSessionId }) => cashSessionId === sessionId)
    .map(({ id, invoiceId, amount, paidAt, label, recordedById }) => ({
      id: school.rowId('cash', invoiceId),
      sessionId,
      kind: 'INCOME' as const,
      amount,
      label,
      paymentId: id,
      createdById: recordedById ?? createdById,
      createdAt: paidAt,
    }));
  const spent = EXPENSES.flatMap((expense) => {
    const { paid, amount, category, supplier } = expense;
    if (!('session' in paid) || paid.session !== session) return [];
    const id = expenseId(school, expense);
    const seller = SUPPLIERS.find(({ key }) => key === supplier);
    return {
      id: school.rowId('cash', id),
      sessionId,
      kind: 'EXPENSE' as const,
      amount: new Prisma.Decimal(amount),
      label: `Dépense : ${category}${seller ? ` (${seller.name})` : ''}`,
      expenseId: id,
      createdById,
      createdAt: instantAt(day, paid.at),
    };
  });
  const others = SESSIONS[session].others.map(({ at, amount, ...facts }, i) => ({
    id: school.rowId('cash', sessionId, i),
    sessionId,
    ...facts,
    amount: new Prisma.Decimal(amount),
    createdById,
    createdAt: instantAt(day, at),
  }));
  return [...received, ...spent, ...others];
}

/** Counted in the evening, with the same sums as the till itself. */
function countOf(
  school: DemoSchool,
  { gap, notes }: NonNullable<SessionPlan['count']>,
  day: string,
  movements: RowOf<'CashMovement'>[],
): Partial<RowOf<'CashRegisterSession'>> {
  const expected = computeExpected(
    Number(OPENING_FLOAT),
    movements.map(({ kind, amount }) => ({ kind, amount: Number(amount) })),
  );
  const counted = Number(new Prisma.Decimal(expected).add(gap));
  return {
    status: 'CLOSED',
    closedById: cashierId(school),
    closedAt: instantAt(day, CLOSED_AT),
    countedAmount: counted,
    expectedAmount: expected,
    variance: computeVariance(expected, counted),
    notes,
  };
}
