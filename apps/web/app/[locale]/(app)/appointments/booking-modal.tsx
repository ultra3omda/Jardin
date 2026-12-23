'use client';

import { zodResolver } from '@hookform/resolvers/zod';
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
import { useSchoolClock } from '@/lib/api/school-clock';
import { getMyChildren } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
import { bookingSchema, type BookingValues } from '@/lib/validation/appointments.schemas';

interface Props {
  slot: AppointmentSlot;
  /** The reasons to choose from: at least one. */
  types: AppointmentType[];
  onClose: () => void;
}

function useBooking({ slot, types, onClose }: Props) {
  const toast = useToast();
  const book = useBookAppointment();
  const form = useForm<BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { typeId: types[0]?.id ?? '', studentId: '', note: '' },
  });
  const submit = form.handleSubmit(({ typeId, studentId, note }) =>
    book.mutate(
      { slotId: slot.id, typeId, studentId: studentId || undefined, note: note || undefined },
      {
        onSuccess: () => {
          toast.success('Rendez-vous réservé. Vous serez prévenu de sa confirmation.');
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
  const errorText = useErrorMessage();
  const children = useResource(['my-children'], getMyChildren);
  const { day, hours } = slotTime(slot, useSchoolClock());
  const { form, submit, book } = useBooking(props);
  const { errors, isDirty } = form.formState;

  return (
    <Modal
      open
      title="Réserver un rendez-vous"
      description={`Avec ${slot.staffName}, ${day}, ${hours}.`}
      onClose={onClose}
      dismissible={!isDirty}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <FormField label="Motif" error={errors.typeId?.message}>
          <select required className={SELECT_CLASS} {...form.register('typeId')}>
            {types.map(({ id, name, durationMin }) => (
              <option key={id} value={id}>
                {name} ({durationMin} min)
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Enfant concerné (optionnel)"
          hint={
            children.isError
              ? "La liste de vos enfants n'a pas pu être chargée : nommez l'enfant dans votre message."
              : undefined
          }
        >
          <select className={SELECT_CLASS} {...form.register('studentId')}>
            <option value="">Aucun en particulier</option>
            {children.data?.map(({ id, firstName, lastName }) => (
              <option key={id} value={id}>
                {firstName} {lastName}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Message (optionnel)"
          hint={`Lu par ${slot.staffName} et par la direction.`}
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
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={book.isPending}>
            {book.isPending ? 'Réservation…' : 'Réserver'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
