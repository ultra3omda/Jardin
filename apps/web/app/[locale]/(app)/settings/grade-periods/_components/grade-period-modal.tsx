'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  useCreateGradePeriod,
  useUpdateGradePeriod,
  type GradePeriod,
} from '@/lib/api/grade-periods';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import { schoolYearOfDay, termSchema, type TermValues } from '@/lib/validation/gradebook.schemas';

const ISO_DAY_LENGTH = 10;

interface GradePeriodModalProps {
  /** The one to correct; a new one without it. */
  term?: GradePeriod;
  onClose: () => void;
}

/** Adds or corrects a term. Mounted only while it is open: it starts from this term. */
export function GradePeriodModal({ term, onClose }: GradePeriodModalProps): JSX.Element {
  const create = useCreateGradePeriod();
  const update = useUpdateGradePeriod();
  const { isPending, error } = term ? update : create;
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const initial: TermValues = {
    name: term?.name ?? '',
    startDate: term?.startDate.slice(0, ISO_DAY_LENGTH) ?? '',
    endDate: term?.endDate.slice(0, ISO_DAY_LENGTH) ?? '',
  };
  const { register, handleSubmit, watch, formState } = useForm<TermValues>({
    resolver: zodResolver(
      termSchema(term && { schoolYear: term.schoolYear, startDate: initial.startDate }),
    ),
    defaultValues: initial,
  });
  const { errors, isDirty } = formState;
  const schoolYear = term?.schoolYear ?? schoolYearOfDay(watch('startDate'));
  const then = (done: string) => ({
    onSuccess: () => {
      toast.success(done);
      onClose();
    },
  });
  const save = handleSubmit((values) => {
    if (term) update.mutate({ id: term.id, ...values }, then('Période modifiée.'));
    else create.mutate(values, then('Période ajoutée.'));
  });

  return (
    <Modal
      open
      title={term ? 'Modifier la période' : 'Nouvelle période'}
      onClose={onClose}
      dismissible={!isDirty}
    >
      <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
        <FormField label="Nom" error={errors.name?.message}>
          <Input required placeholder="Trimestre 1" {...register('name')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Date de début"
            hint={schoolYear ? `Année scolaire ${schoolYear}` : undefined}
            error={errors.startDate?.message}
          >
            <Input required type="date" {...register('startDate')} />
          </FormField>
          <FormField label="Date de fin" error={errors.endDate?.message}>
            <Input required type="date" {...register('endDate')} />
          </FormField>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Enregistrement…' : term ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
