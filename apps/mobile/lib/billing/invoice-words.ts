import { asWritten, isPaymentMethod, isoDateIn } from '@ecole-saas/shared';

import type { Invoice, Payment } from '@/lib/api/billing';
import { formatDay } from '@/lib/api/school-day';
import i18n, { currentLanguage } from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';

type Named = Pick<Invoice, 'number' | 'studentName' | 'title'>;

const said = (texts: (string | null)[]): string[] =>
  texts.filter((text): text is string => Boolean(text));

/** What an invoice is called in a sentence: its number, or its title for the few that have none. */
export const numberOf = ({ number, title }: Pick<Invoice, 'number' | 'title'>): string =>
  asWritten(number ?? title, currentLanguage());

const numbered = (invoice: Pick<Invoice, 'number' | 'title'>): string | null =>
  invoice.number && i18n.t('payments.invoiceNumber', { number: numberOf(invoice) });

/** For whom an invoice is; what it is for when it is for no pupil in particular. */
export const headingOf = ({ studentName, title }: Named): string => studentName ?? title;

/** What it is for, the class, the number: what the heading leaves out. */
export const detailsOf = (invoice: Named & Pick<Invoice, 'className'>): string =>
  listOf(said([invoice.studentName && invoice.title, invoice.className, numbered(invoice)]));

/** "Lina Ben Ali, Facture 2027-000012": enough to tell it from the others of the pupil. */
export const invoiceName = (invoice: Named): string =>
  listOf(said([headingOf(invoice), numbered(invoice) ?? (invoice.studentName && invoice.title)]));

/** The day of a payment where the school is, which may not be that of the phone. */
export const paymentDay = ({ paidAt }: Pick<Payment, 'paidAt'>, zone: string): string =>
  formatDay(isoDateIn(zone, new Date(paidAt)));

/** "Chèque". A method that Klasso no longer offers is shown as it was written. */
export const methodName = (method: string): string =>
  isPaymentMethod(method) ? i18n.t(`finance.methods.${method}`) : method;
