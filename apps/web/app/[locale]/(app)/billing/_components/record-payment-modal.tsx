'use client';

import { useTranslations } from 'next-intl';

import { Modal } from '@/components/ui/modal';
import { useInvoice, type Invoice } from '@/lib/api/billing';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { useReceivePayment } from '@/lib/billing/use-receive-payment';
import { useFormats } from '@/lib/i18n/use-formats';

import { PaymentForm } from './payment-form';
import { PaymentReceived } from './payment-received';

interface Props {
  invoice: Invoice;
  onClose: () => void;
}

/** Records a payment, then says what is left to pay and gives the receipt. */
export function RecordPaymentModal({ invoice, onClose }: Props) {
  const t = useTranslations('invoices');
  const { list } = useFormats();
  const numberOf = useInvoiceNumber();
  // Read again when it opens: a colleague may have recorded a payment since the list was loaded.
  const current = useInvoice(invoice.id, invoice).data ?? invoice;
  const receiving = useReceivePayment(current);
  const { received, isSending } = receiving;

  const name = t('invoiceNumber', { number: numberOf(invoice) });
  return (
    <Modal
      open
      title={received ? t('receivedTitle') : t('receive')}
      description={invoice.studentName ? list([name, invoice.studentName]) : name}
      onClose={onClose}
      dismissible={received !== undefined}
      isBusy={isSending}
    >
      {received ? (
        <PaymentReceived {...received} onClose={onClose} />
      ) : (
        <PaymentForm invoice={current} receiving={receiving} onCancel={onClose} />
      )}
    </Modal>
  );
}
