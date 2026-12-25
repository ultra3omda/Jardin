'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { AmountField, LongTextField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { openTheTill } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { LONGEST_NOTE, openingSchema } from '@/lib/till/till-schema';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

type Values = z.infer<typeof openingSchema>;

/** Opens the till of the day with the money it holds. */
export function OpenSessionModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const form = useForm<Values>({
    resolver: useSchemaResolver(openingSchema),
    defaultValues: { notes: '' },
  });
  const open = useMoneyWrite(openTheTill);
  const send = useSendOnce(async ({ openingFloat, notes }: Values) => {
    await open.mutateAsync({ openingFloat, notes: notes || undefined });
    toast.success(t('opened'));
    onClose();
  });

  return (
    <Modal open title={t('open')} onClose={onClose} dismissible={false} isBusy={open.isPending}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <AmountField name="openingFloat" label={t('float')} hint={t('floatHint')} required />
          <LongTextField name="notes" label={t('note')} maxLength={LONGEST_NOTE} />
          <WriteFailed what={t('notOpened')} maybe={t('maybeOpened')} error={open.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={open.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={open.isPending}>
              {open.isPending ? tCommon('pleaseWait') : t('open')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
