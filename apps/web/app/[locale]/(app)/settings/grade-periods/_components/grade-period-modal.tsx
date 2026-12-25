'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const ISO_DAY_LENGTH = 10;

interface GradePeriodModalProps {
  /** The one to correct; a new one without it. */
  term?: GradePeriod;
  onClose: () => void;
}

function useTermForm({ term, onClose }: GradePeriodModalProps) {
  const t = useTranslations('terms');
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
  // Made once: the form keeps the checks it started with.
  const [schema] = useState(() =>
    termSchema(term && { schoolYear: term.schoolYear, startDate: initial.startDate }),
  );
  const form = useForm<TermValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: initial,
  });
  const then = (done: string) => ({
    onSuccess: () => {
      toast.success(done);
      onClose();
    },
  });
  const save = form.handleSubmit((values) => {
    if (term) update.mutate({ id: term.id, ...values }, then(t('saved')));
    else create.mutate(values, then(t('created')));
  });
  return {
    form,
    schoolYear: term?.schoolYear ?? schoolYearOfDay(form.watch('startDate')),
    save,
    isSaving: isPending,
    error: error && errorMessage(error),
  };
}

/** Adds or corrects a term. Mounted only while it is open: it starts from this term. */
export function GradePeriodModal(props: GradePeriodModalProps): JSX.Element {
  const t = useTranslations('terms');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const { term, onClose } = props;
  const { form, schoolYear, save, isSaving, error } = useTermForm(props);
  const { register } = form;
  const { errors, isDirty } = form.formState;

  return (
    <Modal
      open
      title={t(term ? 'editTitle' : 'new')}
      onClose={onClose}
      dismissible={!isDirty}
      isBusy={isSaving}
    >
      <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
        <FormField label={tField('name')} error={errors.name?.message}>
          <Input id="gp-name" required placeholder={t('nameExample')} {...register('name')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={tField('startDate')}
            hint={schoolYear ? t('inYear', { year: schoolYear }) : undefined}
            error={errors.startDate?.message}
          >
            <Input id="gp-start" required type="date" {...register('startDate')} />
          </FormField>
          <FormField label={tField('endDate')} error={errors.endDate?.message}>
            <Input id="gp-end" required type="date" {...register('endDate')} />
          </FormField>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isSaving}>
            {tCommon(isSaving ? 'saving' : term ? 'save' : 'create')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
