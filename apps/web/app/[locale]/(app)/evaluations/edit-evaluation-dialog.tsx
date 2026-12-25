'use client';

import { useTranslations } from 'next-intl';
import { useController, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useUpdateEvaluation, type Evaluation } from '@/lib/api/evaluations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import {
  evaluationDetailsSchema,
  type EvaluationDetailsValues,
} from '@/lib/validation/gradebook.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { EvaluationDetailsFields } from './evaluation-details-fields';

interface EditEvaluationDialogProps {
  evaluation: Evaluation;
  onClose: () => void;
}

function useEditEvaluation({ evaluation, onClose }: EditEvaluationDialogProps) {
  const t = useTranslations('evaluations');
  const update = useUpdateEvaluation();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const form = useForm<EvaluationDetailsValues>({
    resolver: useSchemaResolver(evaluationDetailsSchema),
    defaultValues: {
      title: evaluation.title,
      date: evaluation.date.slice(0, 10),
      maxScore: evaluation.maxScore,
    },
  });
  const save = form.handleSubmit((details) =>
    update.mutate(
      { id: evaluation.id, ...details },
      {
        onSuccess: () => {
          toast.success(t('saved'));
          onClose();
        },
      },
    ),
  );
  return {
    form,
    save,
    isSaving: update.isPending,
    error: update.isError ? errorMessage(update.error) : null,
  };
}

/** Corrects the title, the date and the scale of a test. */
export function EditEvaluationDialog(props: EditEvaluationDialogProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const { evaluation, onClose } = props;
  const { className, subjectName, gradePeriodName, gradeCount: count } = evaluation;
  const { form, save, isSaving, error } = useEditEvaluation(props);
  const { register, control, formState } = form;
  const { field: maxScore } = useController({ control, name: 'maxScore' });

  return (
    <Modal
      open
      title={t('editTitle')}
      description={list([className, subjectName, gradePeriodName])}
      onClose={onClose}
      dismissible={!formState.isDirty}
      isBusy={isSaving}
    >
      <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
        <EvaluationDetailsFields
          fields={{ title: register('title'), date: register('date'), maxScore }}
          errors={formState.errors}
          scaleLock={count > 0 ? t('scaleLocked', { count }) : undefined}
        />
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
            {tCommon(isSaving ? 'saving' : 'save')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
