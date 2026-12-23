'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useUpdateEvaluation, type Evaluation } from '@/lib/api/evaluations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import {
  evaluationDetailsSchema,
  type EvaluationDetailsValues,
} from '@/lib/validation/gradebook.schemas';

import { EvaluationDetailsFields } from './evaluation-details-fields';

function scaleLock(gradeCount: number): string | undefined {
  if (gradeCount === 0) return undefined;
  const typed = gradeCount > 1 ? `${gradeCount} notes sont` : 'Une note est';
  return `${typed} déjà saisie${gradeCount > 1 ? 's' : ''} : le barème ne peut plus changer.`;
}

interface EditEvaluationDialogProps {
  evaluation: Evaluation;
  onClose: () => void;
}

function useEditEvaluation({ evaluation, onClose }: EditEvaluationDialogProps) {
  const update = useUpdateEvaluation();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const form = useForm<EvaluationDetailsValues>({
    resolver: zodResolver(evaluationDetailsSchema),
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
          toast.success('Évaluation modifiée.');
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
  const { evaluation, onClose } = props;
  const { form, save, isSaving, error } = useEditEvaluation(props);
  const { register, formState } = form;

  return (
    <Modal
      open
      title="Modifier l'évaluation"
      description={`${evaluation.className}, ${evaluation.subjectName}, ${evaluation.gradePeriodName}`}
      onClose={onClose}
      dismissible={!formState.isDirty}
    >
      <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
        <EvaluationDetailsFields
          fields={{
            title: register('title'),
            date: register('date'),
            maxScore: register('maxScore', { valueAsNumber: true }),
          }}
          errors={formState.errors}
          scaleLock={scaleLock(evaluation.gradeCount)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
