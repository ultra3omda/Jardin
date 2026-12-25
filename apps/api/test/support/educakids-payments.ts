/** Invented payments, as an export lists them and as Klasso knows them. */
import type { AttachedPayment } from '../../src/imports/educakids/attach-payments';
import type { PaymentFile, PaymentRow } from '../../src/imports/educakids/payment-rows';
import { type PaymentsPlan, planPayments } from '../../src/imports/educakids/plan-payments';
import type { KnownPayment } from '../../src/imports/educakids/school-snapshot';

export const row = (line: number, data: Partial<PaymentRow> = {}): PaymentRow => ({
  ref: `cash#${line}`,
  method: 'cash',
  name: 'Sami Testfam',
  level: '3 ans',
  className: 'Les Essais',
  fee: 'Scolarité',
  month: 'February',
  millimes: 150_000,
  day: '2026-02-11',
  paidOn: '2026-02-11',
  dueOn: '2026-02-11',
  chequeNumber: null,
  bank: null,
  ...data,
});

export const cheque = (line: number, data: Partial<PaymentRow> = {}): PaymentRow =>
  row(line, {
    ref: `cheque#${line}`,
    method: 'cheque',
    day: '2026-03-05',
    paidOn: '2025-10-05',
    dueOn: '2026-03-05',
    chequeNumber: '0001234',
    bank: 'BANQUE ESSAI',
    ...data,
  });

/** What the first import wrote for a row: a title in English, no line, the day of the import. */
export const legacy = (invoiceId: string, data: Partial<KnownPayment> = {}): KnownPayment => ({
  invoiceId,
  ref: 'ek-pay-cash-0',
  pupilId: 'pupil-1',
  title: 'Scolarité — February',
  millimes: 150_000,
  status: 'PAID',
  paidOn: '2026-02-11',
  dueOn: '2026-02-11',
  issuedOn: '2026-06-13',
  hasLine: false,
  settlements: [{ id: `settlement-${invoiceId}`, paidOn: '2026-02-11', notes: null }],
  ...data,
});

export function plan(rows: PaymentRow[], known: KnownPayment[] = [], unread: PaymentRow[] = []) {
  const attached = rows.map(
    (item): AttachedPayment => ({
      row: item,
      pupilId: 'pupil-1',
      isOtherClass: item.className === 'Les Grands',
    }),
  );
  const files = (['cash', 'cheque'] as const).map(
    (method): PaymentFile => ({
      method,
      rows: [...rows, ...unread].filter((item) => item.method === method),
      unreadable: [],
      totals: [],
    }),
  );
  let created = 0;
  return planPayments({
    attached,
    files,
    known,
    today: '2026-12-23',
    newId: () => `new-${++created}`,
  });
}

/** The invoices a plan writes, as the next import finds them. */
export const written = ({ create }: PaymentsPlan): KnownPayment[] =>
  create.map((payment) => ({
    invoiceId: payment.invoiceId,
    ref: payment.externalRef,
    pupilId: payment.pupilId,
    title: payment.title,
    millimes: payment.millimes,
    status: 'PAID',
    paidOn: payment.settlement.paidOn,
    dueOn: payment.dueOn,
    issuedOn: payment.settlement.paidOn,
    hasLine: true,
    settlements: [
      {
        id: `settlement-${payment.invoiceId}`,
        paidOn: payment.settlement.paidOn,
        notes: payment.settlement.notes,
      },
    ],
  }));

export const codes = ({ remarks }: PaymentsPlan) =>
  remarks.map(({ code, item }) => `${code} ${item}`);
export const nothing = { create: [], repair: [], remarks: [] };
