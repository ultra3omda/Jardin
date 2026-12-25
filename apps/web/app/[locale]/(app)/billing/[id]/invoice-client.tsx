'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InvoiceMissing } from '@/components/billing/invoice-missing';
import { InvoiceView } from '@/components/billing/invoice-view';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useInvoice, type Invoice, type InvoicePayment } from '@/lib/api/billing';

import { CancelInvoiceModal } from '../_components/cancel-invoice-modal';
import { EditInvoiceModal } from '../_components/edit-invoice-modal';
import { InvoiceActions, type InvoiceAction } from '../_components/invoice-actions';
import { RecordPaymentModal } from '../_components/record-payment-modal';
import { UndoPaymentModal } from '../_components/undo-payment-modal';

const LIST = '/billing';

interface Props {
  id: string;
  /** « Encaisser » of the unpaid instalments leads here: the payment is what it asks for. */
  isReceiving?: boolean;
}

/** One invoice, for the direction: what it is made of, what came in, and what can still change. */
export function InvoiceClient({ id, isReceiving = false }: Props) {
  const { data: invoice, isPending, error, refetch } = useInvoice(id);
  if (isPending) return <TableSkeleton rows={4} cols={4} />;
  if (!invoice) {
    return <InvoiceMissing error={error} listHref={LIST} onRetry={() => void refetch()} />;
  }
  return <OpenInvoice invoice={invoice} isReceiving={isReceiving && invoice.balance > 0} />;
}

function OpenInvoice({ invoice, isReceiving }: { invoice: Invoice; isReceiving: boolean }) {
  const t = useTranslations('invoices');
  const [action, setAction] = useState<InvoiceAction | null>(isReceiving ? 'receive' : null);
  const [toUndo, setToUndo] = useState<InvoicePayment | null>(null);
  const window = { invoice, onClose: () => setAction(null) };

  return (
    <>
      <InvoiceView
        invoice={invoice}
        back={{ href: LIST, label: t('title') }}
        actions={<InvoiceActions invoice={invoice} onChoose={setAction} />}
        onUndo={setToUndo}
      />
      {action === 'receive' && <RecordPaymentModal {...window} />}
      {action === 'edit' && <EditInvoiceModal {...window} />}
      {action === 'cancel' && <CancelInvoiceModal {...window} />}
      {toUndo && (
        <UndoPaymentModal invoice={invoice} payment={toUndo} onClose={() => setToUndo(null)} />
      )}
    </>
  );
}
