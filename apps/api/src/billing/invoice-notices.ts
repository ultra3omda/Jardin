import { formatMoney, ofName, type Locale } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { NotificationType, type Prisma } from '@prisma/client';

import { CURRENT_STUDENT } from '../students/student-roster';
import { type InvoiceWithDetail, studentNameOf } from './invoice-response';

interface CancelledInvoice {
  /** Its number, else its title. */
  invoice: string;
  student: string;
  /** « d'Amine », « de Lina »: for the French sentence. */
  ofStudent: string;
  amount: string;
}

type Words = (facts: CancelledInvoice) => { title: string; body: string };

const CANCELLED: Record<Locale, Words> = {
  fr: ({ invoice, ofStudent, amount }) => ({
    title: 'Facture annulée',
    body: `La facture ${invoice} ${ofStudent} (${amount}) est annulée : elle n'est plus à payer.`,
  }),
  en: ({ invoice, student, amount }) => ({
    title: 'Invoice cancelled',
    body: `Invoice ${invoice} for ${student} (${amount}) is cancelled: it no longer has to be paid.`,
  }),
  es: ({ invoice, student, amount }) => ({
    title: 'Factura anulada',
    body: `La factura ${invoice} de ${student} (${amount}) está anulada: ya no hay que pagarla.`,
  }),
  ar: ({ invoice, student, amount }) => ({
    title: 'فاتورة ملغاة',
    body: `أُلغيت الفاتورة ${invoice} الخاصة بـ ${student} (${amount}): لم يعد عليك دفعها.`,
  }),
};

/** Keeps a name in the other script in its place in the sentence; nobody sees these marks. */
const isolated = (text: string): string => `\u2068${text}\u2069`;

/**
 * Tells the parents, in the list of their notifications, that an invoice they
 * had received is cancelled. Written with the cancellation: they are told if and
 * only if it is done. The family of a pupil who left hears nothing any more.
 */
export async function tellInvoiceCancelled(
  tx: Prisma.TransactionClient,
  invoice: InvoiceWithDetail,
): Promise<void> {
  const { id, tenantId, studentId, amount, currency } = invoice;
  if (!studentId) return;
  const links = await tx.parentStudent.findMany({
    where: { tenantId, studentId, student: CURRENT_STUDENT, parent: { deletedAt: null } },
    select: { parent: { select: { id: true, locale: true } } },
  });
  const student = studentNameOf(invoice) ?? '';
  await tx.notification.createMany({
    data: links.map(({ parent }) => ({
      id: createId(),
      tenantId,
      userId: parent.id,
      type: NotificationType.INVOICE,
      ...CANCELLED[parent.locale]({
        invoice: isolated(invoice.number ?? invoice.title),
        student: isolated(student),
        ofStudent: isolated(ofName(student)),
        amount: isolated(formatMoney(amount.toNumber(), currency, parent.locale)),
      }),
      data: { invoiceId: id, studentName: student, amount: amount.toNumber() },
    })),
  });
}
