'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormProvider, useForm, useFormContext } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import {
  updateStudent,
  uploadStudentPhoto,
  type StudentChanges,
  type StudentFile,
} from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { initialsOf } from '@/lib/ui/initials';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { editStudentSchema, type EditStudentFormValues } from '@/lib/validation/student.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { ClassField } from '../components/class-field';
import { PhotoUpload, type PhotoChoice } from '../components/photo-upload';
import {
  FieldGrid,
  FormCard,
  HealthCard,
  HomeFields,
  IdentityFields,
  PreviousSchoolingField,
} from '../components/student-fields';
import { toChanges, toFormValues } from '../components/student-form-values';

interface Props {
  student: StudentFile;
  onClose: () => void;
}

/** Every field of a pupil's file. Only what was touched is sent. */
export function EditStudentForm({ student, onClose }: Props) {
  const t = useTranslations('students');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const [photo, setPhoto] = useState<PhotoChoice>();
  const [schema] = useState(() => editStudentSchema({ hasContact: Boolean(student.parentEmail) }));
  const form = useForm<EditStudentFormValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: toFormValues(student),
  });
  const { dirtyFields, isDirty } = form.formState;
  const save = useSaveStudent(student.id, onClose);
  useUnsavedChanges(isDirty || photo !== undefined, save.isPending);

  function choosePhoto(choice: PhotoChoice) {
    save.forgetPhotoError();
    setPhoto(choice);
  }

  const submit = form.handleSubmit((values) => {
    const changes = toChanges(values, dirtyFields);
    if (Object.keys(changes).length === 0 && photo === undefined) return onClose();
    save.start({ changes, photo });
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={submit} noValidate className="space-y-6">
        <FormCard title={t('sections.identity')}>
          <PhotoUpload
            current={student.photoUrl}
            initials={initialsOf(student.firstName, student.lastName)}
            value={photo}
            onChange={choosePhoto}
            error={save.photoError && errorText(save.photoError)}
          />
          <IdentityFields />
        </FormCard>

        <SchoolingCard student={student} />
        <ContactCard />
        <HealthCard />

        {save.error && <Notice role="negative">{errorText(save.error)}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {tCommon('save')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

// Each card registers its own fields: the first error that gets the focus is then the first on screen.

function SchoolingCard({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const { register, watch, formState } = useFormContext<EditStudentFormValues>();
  const present = student.classId ? { id: student.classId, name: student.classroom } : null;
  return (
    <FormCard title={t('sections.schooling')}>
      <FieldGrid>
        <ClassField present={present} hasLeft={watch('status') === 'ALUMNI'} />
        <FormField label={t('situation')}>
          <Select {...register('status')}>
            <option value="ACTIVE">{t('situations.ACTIVE')}</option>
            <option value="ALUMNI">{t('situations.ALUMNI')}</option>
          </Select>
        </FormField>
        <FormField label={t('enrolmentDate')} error={formState.errors.enrollmentDate?.message}>
          <Input type="date" required {...register('enrollmentDate')} />
        </FormField>
      </FieldGrid>
      <PreviousSchoolingField />
    </FormCard>
  );
}

function ContactCard() {
  const t = useTranslations('students');
  const { register, formState } = useFormContext<EditStudentFormValues>();
  return (
    <FormCard title={t('sections.family')}>
      <FormField
        label={t('contactEmail')}
        error={formState.errors.parentEmail?.message}
        hint={t('contactHint', { section: t('sections.parents') })}
      >
        <Input type="email" {...register('parentEmail')} />
      </FormField>
      <HomeFields />
    </FormCard>
  );
}

interface Correction {
  changes: StudentChanges;
  photo: PhotoChoice;
}

/** The photo goes first: when it is refused, the file stays as it was, and the photo says why. */
function useSaveStudent(studentId: string, onSaved: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const sending = useMutation({
    mutationFn: async (photo: File) =>
      uploadStudentPhoto(requireToken(accessToken), studentId, photo),
  });
  const saving = useMutation({
    mutationFn: async ({ changes, photo }: Correction) => {
      const photoUrl = photo && (await sending.mutateAsync(photo));
      return updateStudent(
        requireToken(accessToken),
        studentId,
        photoUrl === undefined ? changes : { ...changes, photoUrl },
      );
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(['student', studentId], saved);
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      // A new contact address may have linked the parent who uses it.
      void queryClient.invalidateQueries({ queryKey: ['parent-relations'] });
      onSaved();
    },
  });
  /** Another photo, or none: the save that this one stopped is over. */
  function forgetPhotoError() {
    if (!sending.error) return;
    sending.reset();
    saving.reset();
  }
  return {
    start: saving.mutate,
    isPending: saving.isPending,
    error: sending.error ? null : saving.error,
    photoError: sending.error,
    forgetPhotoError,
  };
}
