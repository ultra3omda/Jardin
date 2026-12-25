'use client';

import { useTranslations } from 'next-intl';
import { Fragment } from 'react';

import { Link } from '@/i18n/routing';
import type { FeeInvoice } from '@/lib/api/fee-invoices';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

/** For the `<invoices>` of a sentence, and how many they are: `t.rich('…', linksTo(unpaid))`. */
export const linksTo = (invoices: readonly FeeInvoice[]) => ({
  count: invoices.length,
  invoices: () => <InvoiceLinks invoices={invoices} />,
});

/** Their numbers, each leading to its page. */
function InvoiceLinks({ invoices }: { invoices: readonly FeeInvoice[] }) {
  const t = useTranslations('common');
  const { list } = useFormats();
  const numberOf = useInvoiceNumber();
  const comma = list(['', '']);
  return (
    <>
      {invoices.map((invoice, index) => (
        <Fragment key={invoice.id}>
          {index > 0 && comma}
          {/* In another tab: the window says what comes next, and holds what was typed. */}
          <Link
            href={`/billing/${invoice.id}`}
            target="_blank"
            // A number holds on one line. The few without one have a title, which may be long.
            className={cn('font-medium underline', invoice.number && 'whitespace-nowrap')}
          >
            {numberOf(invoice)}
            <span className="sr-only"> {t('newTab')}</span>
          </Link>
        </Fragment>
      ))}
    </>
  );
}
