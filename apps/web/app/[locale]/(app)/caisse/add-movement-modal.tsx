'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { AmountField, SelectField, TextField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { addMovement } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { LONGEST_LABEL, MOVEMENT_KINDS, movementSchema } from '@/lib/till/till-schema';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

type Values = z.infer<typeof movementSchema>;

/** Records cash that came in or went out without an invoice or an expense. */
export function AddMovementModal({ tillId, onClose }: { tillId: string; onClose: () => void }) {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const form = useForm<Values>({
    resolver: useSchemaResolver(movementSchema),
    defaultValues: { kind: 'INCOME', label: '' },
  });
  const add = useMoneyWrite(addMovement);
  const send = useSendOnce(async (movement: Values) => {
    await add.mutateAsync({ tillId, ...movement });
    toast.success(t('added'));
    onClose();
  });

  return (
    <Modal
      open
      title={t('newMovement')}
      onClose={onClose}
      dismissible={false}
      isBusy={add.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <SelectField name="kind" label={t('kind')}>
            {MOVEMENT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`kinds.${kind}`)}
              </option>
            ))}
          </SelectField>
          <AmountField name="amount" label={t('amount')} required />
          <TextField
            name="label"
            label={t('label')}
            placeholder={t('labelExample')}
            maxLength={LONGEST_LABEL}
            required
          />
          <WriteFailed what={t('notAdded')} maybe={t('maybeAdded')} error={add.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={add.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={add.isPending}>
              {add.isPending ? tCommon('pleaseWait') : t('add')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
