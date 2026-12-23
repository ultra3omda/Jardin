'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm, useFormContext } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  updateStudent,
  uploadStudentPhoto,
  type StudentChanges,
  type StudentFile,
} from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { editStudentSchema, type EditStudentFormValues } from '@/lib/validation/student.schemas';

import { ClassField } from '../components/class-field';
import { PhotoUpload, type PhotoChoice } from '../components/photo-upload';
import {
  FieldGrid,
  FormCard,
  HealthCard,
  HomeFields,
  IdentityFields,
  PreviousSchoolingField,
  SELECT,
} from '../components/student-fields';
import { toChanges, toFormValues } from '../components/student-form-values';

interface Props {
  student: StudentFile;
  onClose: () => void;
}

/** Every field of a pupil's file. Only what was touched is sent. */
export function EditStudentForm({ student, onClose }: Props) {
  const errorText = useErrorMessage();
  const [photo, setPhoto] = useState<PhotoChoice>();
  const form = useForm<EditStudentFormValues>({
    resolver: zodResolver(editStudentSchema({ hasContact: Boolean(student.parentEmail) })),
    defaultValues: toFormValues(student),
  });
  const { dirtyFields, isDirty } = form.formState;
  useUnsavedChanges(isDirty || photo !== undefined);
  const save = useSaveStudent(student.id, onClose);

  const submit = form.handleSubmit((values) => {
    const changes = toChanges(values, dirtyFields);
    if (Object.keys(changes).length === 0 && photo === undefined) return onClose();
    save.mutate({ changes, photo });
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={submit} noValidate className="space-y-6">
        <FormCard title="Identité">
          <PhotoUpload
            current={student.photoUrl}
            initials={`${student.firstName[0] ?? ''}${student.lastName[0] ?? ''}`}
            value={photo}
            onChange={setPhoto}
          />
          <IdentityFields />
        </FormCard>

        <SchoolingCard student={student} />
        <ContactCard />
        <HealthCard />

        {save.error && (
          <p className="text-sm text-destructive" role="alert">
            {errorText(save.error)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            Annuler
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

// Each card registers its own fields: the first error that gets the focus is then the first on screen.

function SchoolingCard({ student }: { student: StudentFile }) {
  const { isKindergarten } = useSchoolTerms();
  const { register, watch, formState } = useFormContext<EditStudentFormValues>();
  const present = student.classId ? { id: student.classId, name: student.classroom } : null;
  return (
    <FormCard title="Scolarité">
      <FieldGrid>
        <ClassField present={present} hasLeft={watch('status') === 'ALUMNI'} />
        <FormField label="Situation">
          <select className={SELECT} {...register('status')}>
            <option value="ACTIVE">Présent dans l’établissement</option>
            <option value="ALUMNI">
              {isKindergarten ? 'Parti' : 'Ancien élève, diplômé ou parti'}
            </option>
          </select>
        </FormField>
        <FormField label="Date d’inscription" error={formState.errors.enrollmentDate?.message}>
          <Input type="date" required {...register('enrollmentDate')} />
        </FormField>
      </FieldGrid>
      <PreviousSchoolingField />
    </FormCard>
  );
}

function ContactCard() {
  const { register, formState } = useFormContext<EditStudentFormValues>();
  return (
    <FormCard title="Famille et contact">
      <FormField
        label="E-mail de contact"
        error={formState.errors.parentEmail?.message}
        hint="Le compte parent qui utilise cette adresse est lié à la fiche et peut la lire. Pour retirer l’accès d’un parent, déliez-le dans « Parents et tuteurs »."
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

/** The photo goes first: when the storage refuses it, the file stays as it was. */
function useSaveStudent(studentId: string, onSaved: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ changes, photo }: Correction) => {
      const token = requireToken(accessToken);
      const photoUrl = photo && (await uploadStudentPhoto(token, studentId, photo));
      return updateStudent(
        token,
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
}
