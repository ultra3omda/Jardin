'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { undoPayment, type Invoice, type InvoicePayment } from '@/lib/api/billing';
import { useMoneyWrite } from '@/lib/api/money-write';
import { LONGEST_REASON, undoSchema, type UndoValues } from '@/lib/billing/undo-schema';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  invoice: Invoice;
  payment: InvoicePayment;
  onClose: () => void;
}

/** Takes back a payment entered by mistake. The invoice, its instalment and the till follow. */
export function UndoPaymentModal({ invoice, payment, onClose }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const toast = useToast();
  const form = useForm<UndoValues>({
    resolver: useSchemaResolver(undoSchema),
    defaultValues: { reason: '' },
  });
  const undo = useMoneyWrite(undoPayment);
  const send = useSendOnce(async ({ reason }: UndoValues) => {
    await undo.mutateAsync({ invoiceId: invoice.id, paymentId: payment.id, reason });
    toast.success(t('undone'));
    onClose();
  });

  return (
    <Modal
      open
      title={t('undoQuestion', { amount: money(payment.amount, invoice.currency) })}
      description={payment.isInTill ? t('undoCashText') : t('undoText')}
      onClose={onClose}
      dismissible={false}
      isBusy={undo.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <TextField
            name="reason"
            label={t('reason')}
            placeholder={t('reasonExample')}
            hint={t('reasonHint')}
            maxLength={LONGEST_REASON}
            required
          />
          <NotSaved what={t('notUndone')} error={undo.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={undo.isPending}>
              {tCommon('back')}
            </Button>
            <Button type="submit" variant="destructive" disabled={undo.isPending}>
              {undo.isPending ? tCommon('pleaseWait') : t('undo')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
