import {
  formatDateTimeIn,
  formatMoney,
  isoDateIn,
  isPaymentMethod,
  type PaymentMethod,
} from '@ecole-saas/shared';
import { InvoiceStatus, type Payment, type Prisma, TenantType } from '@prisma/client';

import type { InvoiceState } from '../invoice-state';
import type { Letterhead } from '../templates/paper';
import type { InvoiceOnPaper } from './billing-documents.service';

/** What a paper needs to know besides the invoice. */
export interface Printing {
  letterhead: Letterhead;
  /** Of the school: the dates are those that people read there. */
  timeZone: string;
  /** A nursery has groups, not classes. */
  schoolType: TenantType;
  now: Date;
}

/** The fonts of a PDF do not have the narrow space that French puts between thousands. */
const NARROW_SPACE = /\u202f/g;
const PLAIN_SPACE = '\u00a0';

// The words of the site, where the family reads the same invoice.
const METHODS: Record<PaymentMethod, string> = {
  cash: 'Espèces',
  cheque: 'Chèque',
  bank_transfer: 'Virement',
  card: 'Carte',
};
const STATES: Record<InvoiceState['status'], string> = {
  PENDING: 'En attente',
  PARTIAL: 'Payée en partie',
  PAID: 'Payée',
  CANCELLED: 'Annulée',
};
const LATE = 'En retard';

export const printedMoney = (amount: Prisma.Decimal, currency: string): string =>
  formatMoney(amount.toNumber(), currency, 'fr').replace(NARROW_SPACE, PLAIN_SPACE);

/** `2026-10-05` as 05/10/2026. */
export const printedDay = (day: string): string => day.split('-').reverse().join('/');

export const printedDayOf = (moment: Date, timeZone: string): string =>
  printedDay(isoDateIn(timeZone, moment));

export const printedMoment = ({ now, timeZone }: Printing): string =>
  formatDateTimeIn(timeZone, now, 'fr').replace(NARROW_SPACE, PLAIN_SPACE);

/** A method written by an older version is printed as it was. */
export const printedMethod = ({ method }: Pick<Payment, 'method'>): string =>
  isPaymentMethod(method) ? METHODS[method] : method;

export function printedState({
  status,
  isOverdue,
}: Pick<InvoiceState, 'status' | 'isOverdue'>): string {
  if (!isOverdue) return STATES[status];
  return status === InvoiceStatus.PARTIAL ? `${STATES[status]}, ${LATE.toLowerCase()}` : LATE;
}

/** The pupil an invoice is for, with their class and the parent who is called first. */
export function printedPayer(
  { student }: Pick<InvoiceOnPaper, 'student'>,
  { schoolType }: Pick<Printing, 'schoolType'>,
): { name: string; details: string[] } | null {
  if (!student) return null;
  const parent = student.parentRelations[0]?.parent;
  const place = schoolType === TenantType.KINDERGARTEN ? 'Groupe' : 'Classe';
  return {
    name: nameOf(student),
    details: [
      student.class && `${place} : ${student.class.name}`,
      parent && `Parent : ${nameOf(parent)}`,
    ].filter((detail) => !!detail) as string[],
  };
}

const nameOf = ({ firstName, lastName }: { firstName: string; lastName: string }): string =>
  `${firstName} ${lastName}`.trim();
