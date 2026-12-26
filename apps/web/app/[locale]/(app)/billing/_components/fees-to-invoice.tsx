'use client';

import { useTranslations } from 'next-intl';

import { wayTo } from '@/components/ui/elsewhere';
import { useUnpaid, type UnpaidInstalment } from '@/lib/api/fees';
import { withQuery } from '@/lib/api/query-string';
import { useFormats } from '@/lib/i18n/use-formats';

const onNoInvoice = (unpaid: UnpaidInstalment[]) => unpaid.filter(({ invoiceId }) => !invoiceId);

/**
 * An invoice written by hand settles no instalment: written for a fee, the family is asked twice.
 * Said as soon as the pupil is chosen, with the way to where their instalments are invoiced.
 */
export function FeesToInvoice({ studentId }: { studentId: string }) {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  const late = useUnpaid({ when: 'late', studentId });
  const upcoming = useUnpaid({ when: 'upcoming', studentId });
  // Counted by half, it would be wrong. Not known, it holds nobody back.
  if (!late.data || !upcoming.data) return null;
  const lateOnes = onNoInvoice(late.data);
  const toInvoice = [...lateOnes, ...onNoInvoice(upcoming.data)];
  if (toInvoice.length === 0) return null;

  const list = withQuery('/frais/impayes', {
    student: studentId,
    when: lateOnes.length === 0 ? 'upcoming' : undefined,
  });
  return (
    <p
      role="status"
      className="rounded-md border border-caution-dot/40 bg-caution-soft px-4 py-3 text-sm text-accent-foreground"
    >
      {t.rich('feesToInvoice', {
        name: toInvoice[0].studentName,
        count: toInvoice.length,
        amount: money(toInvoice.reduce((sum, { amount }) => sum + amount, 0)),
        link: wayTo(list),
      })}
    </p>
  );
}
