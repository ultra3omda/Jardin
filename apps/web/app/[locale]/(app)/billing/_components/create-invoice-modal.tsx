'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { LongTextField, TextField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { StudentPicker } from '@/components/pickers/student-picker';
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
import { useMoneyWrite } from '@/lib/api/money-write';
import { addDays, useSchoolClock } from '@/lib/api/school-clock';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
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
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { useReadingResolver } from '@/lib/validation/use-reading-resolver';

import { FeesToInvoice } from './fees-to-invoice';
import { InvoiceLineFields } from './invoice-line-fields';

const DAYS_TO_PAY = 30;

/** Bills a family, or nobody in particular. The parents of the pupil are told at once. */
export function CreateInvoiceModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const numberOf = useInvoiceNumber();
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
  // A pupil may lead to their instalments: that choice alone is nothing to lose.
  const isTyped = Object.keys(form.formState.dirtyFields).some((name) => name !== 'studentId');
  useUnsavedChanges(isTyped, create.isPending);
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
      isBusy={create.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          {/* First: whether an invoice has to be written at all may depend on the pupil. */}
          <StudentField />
          <TextField
            name="title"
            label={tFields('title')}
            placeholder={t('titleExample')}
            maxLength={LONGEST_TITLE}
            required
          />
          <TextField name="dueDate" type="date" label={t('dueDate')} required />
          <InvoiceLineFields />
          <LongTextField
            name="notes"
            label={t('notes')}
            hint={t('notesForParents')}
            maxLength={LONGEST_NOTES}
          />
          <WriteFailed what={t('notCreated')} maybe={t('maybeCreated')} error={create.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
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
          {value && <FeesToInvoice studentId={value as string} />}
        </FormItem>
      )}
    />
  );
}
