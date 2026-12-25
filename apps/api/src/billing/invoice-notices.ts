import { formatMoney, intlLocaleOf, type Locale, ofName } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { NotificationType, Prisma } from '@prisma/client';

import { CURRENT_STUDENT } from '../students/student-roster';
import { type InvoiceWithDetail, studentNameOf } from './invoice-response';

interface CancelledInvoices {
  /** Their numbers, else their titles: one, or a list of them. */
  invoices: string;
  student: string;
  /** « d'Amine », « de Lina »: for the French sentence. */
  ofStudent: string;
  amount: string;
}

type Words = (facts: CancelledInvoices) => { title: string; body: string };

interface Notice {
  one: Words;
  several: Words;
  /** Said after either, when they held a fee that the pupil keeps. */
  stillDue: string;
}

const CANCELLED: Record<Locale, Notice> = {
  fr: {
    one: ({ invoices, ofStudent, amount }) => ({
      title: 'Facture annulée',
      body: `La facture ${invoices} ${ofStudent} (${amount}) est annulée : elle n'est plus à payer.`,
    }),
    several: ({ invoices, ofStudent }) => ({
      title: 'Factures annulées',
      body: `Les factures ${invoices} ${ofStudent} sont annulées : elles ne sont plus à payer.`,
    }),
    stillDue: 'Les frais encore dus vous seront facturés de nouveau.',
  },
  en: {
    one: ({ invoices, student, amount }) => ({
      title: 'Invoice cancelled',
      body: `Invoice ${invoices} for ${student} (${amount}) is cancelled: it no longer has to be paid.`,
    }),
    several: ({ invoices, student }) => ({
      title: 'Invoices cancelled',
      body: `Invoices ${invoices} for ${student} are cancelled: they no longer have to be paid.`,
    }),
    stillDue: 'You will be invoiced again for the fees still due.',
  },
  es: {
    one: ({ invoices, student, amount }) => ({
      title: 'Factura anulada',
      body: `La factura ${invoices} de ${student} (${amount}) está anulada: ya no hay que pagarla.`,
    }),
    several: ({ invoices, student }) => ({
      title: 'Facturas anuladas',
      body: `Las facturas ${invoices} de ${student} están anuladas: ya no hay que pagarlas.`,
    }),
    stillDue: 'Las cuotas que sigan pendientes se te facturarán de nuevo.',
  },
  ar: {
    one: ({ invoices, student, amount }) => ({
      title: 'فاتورة ملغاة',
      body: `أُلغيت الفاتورة ${invoices} الخاصة بـ ${student} (${amount}): لم يعد عليك دفعها.`,
    }),
    several: ({ invoices, student }) => ({
      title: 'فواتير ملغاة',
      body: `أُلغيت الفواتير ${invoices} الخاصة بـ ${student}: لم يعد عليك دفعها.`,
    }),
    stillDue: 'ستصلك فاتورة جديدة بالرسوم التي لا تزال مستحقّة.',
  },
};

/** Keeps a name in the other script in its place in the sentence; nobody sees these marks. */
const isolated = (text: string): string => `\u2068${text}\u2069`;

/** The parents who read of it. The family of a pupil who left hears nothing any more. */
export async function parentsToTell(
  db: Pick<Prisma.TransactionClient, 'parentStudent'>,
  tenantId: string,
  studentId: string,
): Promise<{ id: string; locale: Locale }[]> {
  const links = await db.parentStudent.findMany({
    where: { tenantId, studentId, student: CURRENT_STUDENT, parent: { deletedAt: null } },
    select: { parent: { select: { id: true, locale: true } } },
  });
  return links.map(({ parent }) => parent);
}

/**
 * Tells the parents, in the list of their notifications, that invoices of their child that they
 * had received are cancelled: once, however many there are. Written with the cancellation: they
 * are told if and only if it is done.
 */
export async function tellInvoicesCancelled(
  tx: Prisma.TransactionClient,
  invoices: readonly InvoiceWithDetail[],
  { isFeeDue }: { isFeeDue: boolean },
): Promise<void> {
  const [first] = invoices;
  if (!first?.studentId) return;
  const { tenantId, studentId, currency } = first;
  const parents = await parentsToTell(tx, tenantId, studentId);
  const student = studentNameOf(first) ?? '';
  const amount = invoices
    .reduce((sum, invoice) => sum.add(invoice.amount), new Prisma.Decimal(0))
    .toNumber();
  const which =
    invoices.length === 1 ? { invoiceId: first.id } : { invoiceIds: invoices.map(({ id }) => id) };
  await tx.notification.createMany({
    data: parents.map(({ id: userId, locale }) => {
      const { one, several, stillDue } = CANCELLED[locale];
      const { title, body } = (invoices.length === 1 ? one : several)({
        invoices: listed(invoices, locale),
        student: isolated(student),
        ofStudent: isolated(ofName(student)),
        amount: isolated(formatMoney(amount, currency, locale)),
      });
      return {
        id: createId(),
        tenantId,
        userId,
        type: NotificationType.INVOICE,
        title,
        body: isFeeDue ? `${body} ${stillDue}` : body,
        data: { ...which, studentName: student, amount },
      };
    }),
  });
}

/** « 2026-000120, 2026-000121 et 2026-000122 ». */
const listed = (invoices: readonly InvoiceWithDetail[], locale: Locale): string =>
  new Intl.ListFormat(intlLocaleOf(locale), { type: 'conjunction' }).format(
    invoices.map(({ number, title }) => isolated(number ?? title)),
  );
