'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  slotTime,
  useBookAppointment,
  type AppointmentSlot,
  type AppointmentType,
} from '@/lib/api/appointments';
import { getMyChildren } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import { bookingSchema, type BookingValues } from '@/lib/validation/appointments.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  slot: AppointmentSlot;
  /** The reasons to choose from: at least one. */
  types: AppointmentType[];
  onClose: () => void;
}

function useBooking({ slot, types, onClose }: Props) {
  const t = useTranslations('appointments');
  const toast = useToast();
  const book = useBookAppointment();
  const form = useForm<BookingValues>({
    resolver: useSchemaResolver(bookingSchema),
    defaultValues: { typeId: types[0]?.id ?? '', studentId: '', note: '' },
  });
  const submit = form.handleSubmit(({ typeId, studentId, note }) =>
    book.mutate(
      { slotId: slot.id, typeId, studentId: studentId || undefined, note: note || undefined },
      {
        onSuccess: () => {
          toast.success(t('booked'));
          onClose();
        },
      },
    ),
  );
  return { form, submit, book };
}

/** Asks for a time with somebody. Mounted only while it is open. */
export function BookingModal(props: Props): JSX.Element {
  const { slot, types, onClose } = props;
  const t = useTranslations('appointments');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const children = useResource(['my-children'], getMyChildren);
  const { form, submit, book } = useBooking(props);
  const { errors, isDirty } = form.formState;
  const name = slot.staffName ?? t('deletedAccount');

  return (
    <Modal
      open
      title={t('bookTitle')}
      description={t('bookWith', { name, ...slotTime(slot, useFormats()) })}
      onClose={onClose}
      dismissible={!isDirty}
      isBusy={book.isPending}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <FormField label={tFields('reason')} error={errors.typeId?.message}>
          <select required className={SELECT_CLASS} {...form.register('typeId')}>
            {types.map(({ id, name: type, durationMin }) => (
              <option key={id} value={id}>
                {t('typeAndDuration', { type, minutes: durationMin })}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t('child')} hint={children.isError ? t('childrenNotLoaded') : undefined}>
          <select className={SELECT_CLASS} {...form.register('studentId')}>
            <option value="">{t('noChild')}</option>
            {children.data?.map(({ id, firstName, lastName }) => (
              <option key={id} value={id}>
                {firstName} {lastName}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label={t('message')}
          hint={t('messageHint', { name })}
          error={errors.note?.message}
        >
          <textarea rows={3} dir="auto" className={TEXTAREA_CLASS} {...form.register('note')} />
        </FormField>
        {book.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(book.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={book.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={book.isPending}>
            {t(book.isPending ? 'booking' : 'book')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
