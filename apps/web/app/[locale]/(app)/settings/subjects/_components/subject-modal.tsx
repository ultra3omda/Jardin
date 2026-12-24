'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useCreateSubject, useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import { levelsOf, subjectSchema, type SubjectValues } from '@/lib/validation/gradebook.schemas';

interface SubjectModalProps {
  /** The one to correct; a new one without it. */
  subject?: SchoolSubject;
  onClose: () => void;
}

function useSubjectForm({ subject, onClose }: SubjectModalProps) {
  const create = useCreateSubject();
  const update = useUpdateSubject();
  const { isPending, error } = subject ? update : create;
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const form = useForm<SubjectValues>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      name: subject?.name ?? '',
      emoji: subject?.emoji ?? '',
      coefficient: subject?.coefficient ?? 1,
      levels: subject?.levels.join(', ') ?? '',
    },
  });
  const then = (done: string) => ({
    onSuccess: () => {
      toast.success(done);
      onClose();
    },
  });
  const save = form.handleSubmit((values) => {
    const input = { ...values, levels: levelsOf(values.levels) };
    if (subject) update.mutate({ id: subject.id, ...input }, then('Matière modifiée.'));
    else create.mutate(input, then('Matière créée.'));
  });
  return { form, save, isSaving: isPending, error: error && errorMessage(error) };
}

/** Adds or corrects a subject. Mounted only while it is open: it starts from this subject. */
export function SubjectModal(props: SubjectModalProps): JSX.Element {
  const { subject, onClose } = props;
  const { form, save, isSaving, error } = useSubjectForm(props);

  return (
    <Modal
      open
      title={subject ? `Modifier « ${subject.name} »` : 'Nouvelle matière'}
      onClose={onClose}
      dismissible={!form.formState.isDirty}
    >
      <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
        <SubjectFields form={form} />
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
            {isSaving ? 'Enregistrement…' : subject ? 'Enregistrer' : 'Créer'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function SubjectFields({ form }: { form: UseFormReturn<SubjectValues> }): JSX.Element {
  const { register } = form;
  const { errors } = form.formState;
  return (
    <>
      <FormField label="Nom" error={errors.name?.message}>
        <Input id="subject-name" required placeholder="Mathématiques" {...register('name')} />
      </FormField>
      <FormField label="Emoji" hint="Facultatif." error={errors.emoji?.message}>
        <Input id="subject-emoji" placeholder="📐" {...register('emoji')} />
      </FormField>
      <FormField
        label="Coefficient"
        hint="De 1 à 10. Il s'applique aux moyennes et aux prochains bulletins."
        error={errors.coefficient?.message}
      >
        <Input
          id="subject-coeff"
          required
          type="number"
          min={1}
          max={10}
          step="any"
          {...register('coefficient', { valueAsNumber: true })}
        />
      </FormField>
      <FormField
        label="Niveaux concernés"
        hint="Séparés par des virgules. Laissez vide pour tous les niveaux."
        error={errors.levels?.message}
      >
        <Input id="subject-levels" placeholder="CP, CE1, CE2" {...register('levels')} />
      </FormField>
    </>
  );
}
