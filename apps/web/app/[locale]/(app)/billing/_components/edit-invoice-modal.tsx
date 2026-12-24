'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { LongTextField, TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { changeInvoice, type Invoice } from '@/lib/api/billing';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { LONGEST_NOTES } from '@/lib/billing/invoice-schema';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const schema = z.object({
  dueDate: z.string().min(1),
  notes: z.string().trim().max(LONGEST_NOTES),
});

type EditValues = z.infer<typeof schema>;

/** Moves the due date, or changes the notes. The amount stays what the parents were told. */
export function EditInvoiceModal({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const numberOf = useInvoiceNumber();
  const toast = useToast();
  // The page behind reads the invoice again, and a colleague may have changed it meanwhile.
  const [opened] = useState<EditValues>({
    dueDate: invoice.dueDate.slice(0, 'YYYY-MM-DD'.length),
    notes: invoice.notes ?? '',
  });
  const form = useForm<EditValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: opened,
  });
  const change = useMoneyWrite(changeInvoice);
  const send = useSendOnce(async (values: EditValues) => {
    const changed = changedFields(opened, values);
    if (changed.length > 0) {
      await change.mutateAsync({ id: invoice.id, ...onlyChanged(values, changed) });
      toast.success(t('saved'));
    }
    onClose();
  });

  return (
    <Modal
      open
      title={t('editTitle', { number: numberOf(invoice) })}
      description={t('editText')}
      onClose={onClose}
      dismissible={false}
      isBusy={change.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <TextField name="dueDate" type="date" label={t('dueDate')} required />
          <LongTextField
            name="notes"
            label={t('notes')}
            hint={t('notesForParents')}
            maxLength={LONGEST_NOTES}
          />
          <NotSaved what={t('notSaved')} error={change.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={change.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={change.isPending}>
              {change.isPending ? tCommon('pleaseWait') : tCommon('save')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
