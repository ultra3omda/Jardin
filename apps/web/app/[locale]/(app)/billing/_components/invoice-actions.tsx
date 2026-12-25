'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { InvoicePdf } from '@/components/billing/invoice-pdf';
import { Button } from '@/components/ui/button';
import type { Invoice } from '@/lib/api/billing';

export type InvoiceAction = 'receive' | 'edit' | 'cancel';

interface Props {
  invoice: Invoice;
  onChoose: (action: InvoiceAction) => void;
}

/** What the direction can do with an invoice. Nothing changes a cancelled one any more. */
export function InvoiceActions({ invoice, onChoose }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const whyNot = useId();
  if (invoice.status === 'CANCELLED') return <InvoicePdf invoice={invoice} />;

  const hasPayments = invoice.payments.length > 0;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {invoice.balance > 0 && (
          <Button type="button" onClick={() => onChoose('receive')}>
            {t('receive')}
          </Button>
        )}
        <InvoicePdf invoice={invoice} />
        <Button type="button" variant="outline" onClick={() => onChoose('edit')}>
          {tCommon('edit')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={hasPayments}
          aria-describedby={hasPayments ? whyNot : undefined}
          onClick={() => onChoose('cancel')}
        >
          {t('cancel')}
        </Button>
      </div>
      {hasPayments && (
        <p id={whyNot} className="text-sm text-muted-foreground sm:text-end">
          {t('undoFirst')}
        </p>
      )}
    </div>
  );
}
