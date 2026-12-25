'use client';

import { useTranslations } from 'next-intl';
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
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const DEFAULT_DURATION = 30;

/** A reason for families to choose, and how long it takes. Mounted only while it is open. */
export function CreateTypeModal({ onClose }: { onClose: () => void }): JSX.Element {
  const t = useTranslations('appointments');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const errorText = useErrorMessage();
  const create = useCreateType();
  const { register, handleSubmit, formState } = useForm<AppointmentTypeValues>({
    resolver: useSchemaResolver(appointmentTypeSchema),
    defaultValues: { name: '', durationMin: DEFAULT_DURATION },
  });
  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: () => {
        toast.success(t('typeCreated'));
        onClose();
      },
    }),
  );

  return (
    <Modal
      open
      title={t('newTypeTitle')}
      onClose={onClose}
      dismissible={!formState.isDirty}
      isBusy={create.isPending}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <FormField label={tFields('name')} error={formState.errors.name?.message}>
          <Input required dir="auto" placeholder={t('typeExample')} {...register('name')} />
        </FormField>
        <FormField label={tFields('duration')} error={formState.errors.durationMin?.message}>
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
          <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? tCommon('saving') : t('createType')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
