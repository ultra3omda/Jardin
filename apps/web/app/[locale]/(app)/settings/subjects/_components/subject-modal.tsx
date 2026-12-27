'use client';

import { useTranslations } from 'next-intl';
import { Controller, useForm, type UseFormReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { NumberInput } from '@/components/ui/number-input';
import { useCreateSubject, useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import { subjectSchema, type SubjectValues } from '@/lib/validation/gradebook.schemas';
import { typedList } from '@/lib/validation/typed-list';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface SubjectModalProps {
  /** The one to correct; a new one without it. */
  subject?: SchoolSubject;
  onClose: () => void;
}

function useSubjectForm({ subject, onClose }: SubjectModalProps) {
  const t = useTranslations('subjects');
  const create = useCreateSubject();
  const update = useUpdateSubject();
  const { isPending, error } = subject ? update : create;
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const form = useForm<SubjectValues>({
    resolver: useSchemaResolver(subjectSchema),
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
    const input = { ...values, levels: typedList(values.levels) };
    if (subject) update.mutate({ id: subject.id, ...input }, then(t('saved')));
    else create.mutate(input, then(t('created')));
  });
  return { form, save, isSaving: isPending, error: error && errorMessage(error) };
}

/** Adds or corrects a subject. Mounted only while it is open: it starts from this subject. */
export function SubjectModal(props: SubjectModalProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const { subject, onClose } = props;
  const { form, save, isSaving, error } = useSubjectForm(props);

  return (
    <Modal
      open
      title={subject ? t('editTitle', { name: subject.name }) : t('new')}
      onClose={onClose}
      dismissible={!form.formState.isDirty}
      isBusy={isSaving}
    >
      <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
        <SubjectFields form={form} />
        {error && (
          <p role="alert" className="text-sm text-negative">
            {error}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isSaving}>
            {tCommon(isSaving ? 'saving' : subject ? 'save' : 'create')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function SubjectFields({ form }: { form: UseFormReturn<SubjectValues> }): JSX.Element {
  const t = useTranslations('subjects');
  const tField = useTranslations('fields');
  const { register, control } = form;
  const { errors } = form.formState;
  return (
    <>
      <FormField label={tField('name')} error={errors.name?.message}>
        <Input id="subject-name" required placeholder={t('nameExample')} {...register('name')} />
      </FormField>
      <FormField label={t('emoji')} hint={t('emojiHint')} error={errors.emoji?.message}>
        <Input id="subject-emoji" placeholder={t('emojiExample')} {...register('emoji')} />
      </FormField>
      <Controller
        control={control}
        name="coefficient"
        render={({ field }) => (
          <FormField
            label={t('coefficient')}
            hint={t('coefficientHint')}
            error={errors.coefficient?.message}
          >
            <NumberInput id="subject-coeff" required {...field} />
          </FormField>
        )}
      />
      <FormField label={t('levelsField')} hint={t('levelsHint')} error={errors.levels?.message}>
        <Input id="subject-levels" placeholder={t('levelsExample')} {...register('levels')} />
      </FormField>
    </>
  );
}
