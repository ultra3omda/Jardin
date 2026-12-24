'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { LongTextField, TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { StudentPicker } from '@/components/pickers/student-picker';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { createInvoice } from '@/lib/api/billing';
import { mayBeRecorded, useMoneyWrite } from '@/lib/api/money-write';
import { addDays, useSchoolClock } from '@/lib/api/school-clock';
import { numberOf } from '@/lib/billing/invoice-name';
import {
  EMPTY_LINE,
  invoiceSchema,
  LONGEST_NOTES,
  LONGEST_TITLE,
  type ReadInvoice,
  type TypedInvoice,
} from '@/lib/billing/invoice-schema';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { useReadingResolver } from '@/lib/validation/use-reading-resolver';

import { InvoiceLineFields } from './invoice-line-fields';

const DAYS_TO_PAY = 30;

/** Bills a family, or nobody in particular. The parents of the pupil are told at once. */
export function CreateInvoiceModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const toast = useToast();
  const { today } = useSchoolClock();
  const form = useForm<TypedInvoice, unknown, ReadInvoice>({
    resolver: useReadingResolver(invoiceSchema),
    defaultValues: {
      title: '',
      studentId: '',
      dueDate: addDays(today(), DAYS_TO_PAY),
      notes: '',
      lines: [EMPTY_LINE],
    },
  });
  const create = useMoneyWrite(createInvoice);
  const send = useSendOnce(async ({ studentId, notes, lines, ...invoice }: ReadInvoice) => {
    const created = await create.mutateAsync({
      ...invoice,
      studentId: studentId || undefined,
      notes: notes || undefined,
      items: lines,
    });
    toast.success(t('created', { number: numberOf(created) }));
    onClose();
  });

  return (
    <Modal
      open
      size="xl"
      title={t('new')}
      description={t('newText')}
      onClose={onClose}
      dismissible={false}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <TextField
            name="title"
            label={tFields('title')}
            placeholder={t('titleExample')}
            maxLength={LONGEST_TITLE}
            required
          />
          <StudentField />
          <TextField name="dueDate" type="date" label={t('dueDate')} required />
          <InvoiceLineFields />
          <LongTextField name="notes" label={t('notes')} maxLength={LONGEST_NOTES} />
          <NotCreated error={create.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? tCommon('pleaseWait') : t('create')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}

function StudentField() {
  const t = useSchoolTexts('invoices');
  const tFields = useSchoolTexts('fields');
  return (
    <FormField
      name="studentId"
      render={({ field: { value, onChange } }) => (
        <FormItem>
          <FormLabel>{tFields('student')}</FormLabel>
          <FormControl>
            <StudentPicker value={value as string} onChange={onChange} />
          </FormControl>
          <FormDescription>{t('withoutStudent')}</FormDescription>
        </FormItem>
      )}
    />
  );
}

/** Why the invoice is not created, or that nobody knows whether it is. */
function NotCreated({ error }: { error: unknown }) {
  const t = useTranslations('invoices');
  if (!mayBeRecorded(error)) return <NotSaved what={t('notCreated')} error={error} />;
  return (
    <Alert variant="destructive">
      <AlertDescription>{t('maybeCreated')}</AlertDescription>
    </Alert>
  );
}
