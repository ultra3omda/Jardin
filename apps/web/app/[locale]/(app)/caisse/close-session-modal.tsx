'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';

import { AmountField, LongTextField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { TillGap } from '@/components/till/till-gap';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Notice } from '@/components/ui/notice';
import { ApiError } from '@/lib/api/api-error';
import { closeTheTill, type Closure, type OpenTill } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useFormats } from '@/lib/i18n/use-formats';
import { countSchema, LONGEST_NOTE, typedGap } from '@/lib/till/till-schema';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  till: OpenTill;
  onClose: () => void;
  onClosed: (closure: Closure) => void;
}

type Values = z.infer<ReturnType<typeof countSchema>>;

/** Counts the till and closes it. What is missing, or too much, has to be explained. */
export function CloseSessionModal({ till: { id, liveExpected }, onClose, onClosed }: Props) {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const schema = useMemo(() => countSchema(liveExpected), [liveExpected]);
  const form = useForm<Values>({
    resolver: useSchemaResolver(schema),
    defaultValues: { notes: '' },
  });
  const gap = typedGap(liveExpected, useWatch({ control: form.control, name: 'countedAmount' }));
  const close = useMoneyWrite(closeTheTill);
  const send = useSendOnce(async ({ countedAmount, notes }: Values) => {
    onClosed(await close.mutateAsync({ tillId: id, countedAmount, notes: notes || undefined }));
  });

  return (
    <Modal
      open
      title={t('close')}
      description={t('closeText')}
      onClose={onClose}
      dismissible={false}
      isBusy={close.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <p className="flex flex-wrap justify-between gap-2 text-sm">
            {t('expected')}
            <span className="font-semibold tabular-nums text-foreground">
              {money(liveExpected)}
            </span>
          </p>
          <AmountField name="countedAmount" label={t('counted')} required />
          <p role="status" className="text-sm">
            {gap !== undefined && <TillGap variance={gap} />}
          </p>
          <LongTextField
            name="notes"
            label={t('note')}
            hint={gap ? t('explain') : undefined}
            required={Boolean(gap)}
            maxLength={LONGEST_NOTE}
          />
          {/* Read before the last button: what closing settles for good. It was there with the form. */}
          <Notice role="caution" announce={false}>
            {t('closeFinal')}
          </Notice>
          <NotClosed error={close.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={close.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={close.isPending}>
              {close.isPending ? tCommon('pleaseWait') : t('close')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}

/** What the till should hold, when money came in or went out during the count. */
function newlyExpected(error: unknown): number | undefined {
  if (!(error instanceof ApiError) || error.code !== 'VARIANCE_NOTE_REQUIRED') return undefined;
  const { expected } = (error.body ?? {}) as { expected?: unknown };
  return typeof expected === 'number' ? expected : undefined;
}

function NotClosed({ error }: { error: unknown }) {
  const t = useTranslations('caisse');
  const { money } = useFormats();
  const expected = newlyExpected(error);
  if (expected === undefined) {
    return <WriteFailed what={t('notClosed')} maybe={t('maybeClosed')} error={error} />;
  }
  return (
    <Alert variant="destructive">
      <AlertDescription>{t('newExpected', { amount: money(expected) })}</AlertDescription>
    </Alert>
  );
}
