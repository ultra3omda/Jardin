'use client';

import { useTranslations } from 'next-intl';

import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { cancelInvoice, type Invoice } from '@/lib/api/billing';
import { useMoneyWrite } from '@/lib/api/money-write';
import { numberOf } from '@/lib/billing/invoice-name';
import { useToast } from '@/lib/ui/use-toast';

/** Asks before cancelling an invoice: the parents are told, and nothing brings it back. */
export function CancelInvoiceModal({
  invoice,
  onClose,
}: {
  invoice: Invoice;
  onClose: () => void;
}) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const cancel = useMoneyWrite(cancelInvoice);
  const confirm = useSendOnce(async (id: string) => {
    await cancel.mutateAsync(id);
    toast.success(t('cancelled'));
    onClose();
  });

  return (
    <Modal
      open
      size="sm"
      title={t('cancelQuestion', { number: numberOf(invoice) })}
      description={t('cancelText')}
      onClose={onClose}
      dismissible={!cancel.isPending}
      closeButton={false}
    >
      <NotSaved what={t('notCancelled')} error={cancel.error} />
      <ModalActions>
        <Button type="button" variant="outline" disabled={cancel.isPending} onClick={onClose}>
          {tCommon('back')}
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={cancel.isPending}
          onClick={() => confirm(invoice.id)}
        >
          {cancel.isPending ? tCommon('pleaseWait') : t('cancel')}
        </Button>
      </ModalActions>
    </Modal>
  );
}
