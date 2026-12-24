'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { LongTextField, TextField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  changeSupplier,
  createSupplier,
  type Supplier,
  type SupplierDetails,
} from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { LONGEST, supplierSchema } from '@/lib/till/expense-schema';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  /** The one to change; none for a new one. */
  supplier?: Supplier;
  onClose: () => void;
}

const storedIn = (supplier?: Supplier): SupplierDetails => ({
  name: supplier?.name ?? '',
  phone: supplier?.phone ?? '',
  email: supplier?.email ?? '',
  taxId: supplier?.taxId ?? '',
  notes: supplier?.notes ?? '',
});

/** Adds a supplier, or changes what is known of one. */
export function SupplierModal({ supplier, onClose }: Props) {
  const t = useTranslations('suppliers');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const toast = useToast();
  const stored = storedIn(supplier);
  const form = useForm<SupplierDetails>({
    resolver: useSchemaResolver(supplierSchema),
    defaultValues: stored,
  });
  const write = useMoneyWrite((token, values: SupplierDetails) => {
    if (!supplier) return createSupplier(token, values);
    const changes = onlyChanged(values, changedFields(stored, values));
    return changeSupplier(token, { id: supplier.id, ...changes });
  });
  const send = useSendOnce(async (values: SupplierDetails) => {
    if (supplier && changedFields(stored, values).length === 0) return onClose();
    await write.mutateAsync(values);
    toast.success(supplier ? t('saved') : t('added'));
    onClose();
  });

  return (
    <Modal
      open
      size="lg"
      title={supplier ? t('editTitle', { name: supplier.name }) : t('new')}
      onClose={onClose}
      dismissible={false}
      isBusy={write.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <TextField
            name="name"
            label={tFields('name')}
            placeholder={t('nameExample')}
            maxLength={LONGEST.name}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="phone" type="tel" label={t('phone')} maxLength={LONGEST.phone} />
            <TextField name="email" type="email" label={t('email')} maxLength={LONGEST.email} />
          </div>
          <TextField name="taxId" label={t('taxId')} maxLength={LONGEST.taxId} />
          <LongTextField name="notes" label={t('notes')} maxLength={LONGEST.notes} />
          <WriteFailed
            what={supplier ? t('notSaved') : t('notAdded')}
            maybe={t('maybeSaved')}
            error={write.error}
          />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={write.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={write.isPending}>
              {write.isPending ? tCommon('pleaseWait') : supplier ? tCommon('save') : t('add')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
