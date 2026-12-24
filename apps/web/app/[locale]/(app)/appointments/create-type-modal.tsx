'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useCreateType } from '@/lib/api/appointments';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import {
  appointmentTypeSchema,
  MAX_DURATION,
  MIN_DURATION,
  type AppointmentTypeValues,
} from '@/lib/validation/appointments.schemas';

const DEFAULT_DURATION = 30;

/** A reason for families to choose, and how long it takes. Mounted only while it is open. */
export function CreateTypeModal({ onClose }: { onClose: () => void }): JSX.Element {
  const toast = useToast();
  const errorText = useErrorMessage();
  const create = useCreateType();
  const { register, handleSubmit, formState } = useForm<AppointmentTypeValues>({
    resolver: zodResolver(appointmentTypeSchema),
    defaultValues: { name: '', durationMin: DEFAULT_DURATION },
  });
  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: () => {
        toast.success('Type de rendez-vous créé.');
        onClose();
      },
    }),
  );

  return (
    <Modal
      open
      title="Nouveau type de rendez-vous"
      onClose={onClose}
      dismissible={!formState.isDirty}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <FormField label="Nom" error={formState.errors.name?.message}>
          <Input required placeholder="ex. Suivi scolaire" {...register('name')} />
        </FormField>
        <FormField label="Durée (minutes)" error={formState.errors.durationMin?.message}>
          <Input
            required
            type="number"
            min={MIN_DURATION}
            max={MAX_DURATION}
            step={5}
            {...register('durationMin', { valueAsNumber: true })}
          />
        </FormField>
        {create.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(create.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Enregistrement…' : 'Créer le type'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
