'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { NoSubjectHint } from '@/components/classes/no-subject-hint';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { assignTeacher, type NewClassTeacher, type SchoolClass } from '@/lib/api/classes';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { NO_SUBJECT, SELECT, SubjectOptions, TeacherOptions, WhenReady } from './class-choices';
import { useClassChoices, type ClassChoices } from './use-class-choices';

const assignmentSchema = z.object({
  teacherUserId: z.string().min(1, 'Choisissez une personne.'),
  /** Empty for somebody who has the whole class. */
  subject: z.string(),
  isMainTeacher: z.boolean(),
});
type AssignmentValues = z.infer<typeof assignmentSchema>;

interface Props {
  schoolClass: SchoolClass;
  onDone: () => void;
}

/** Gives a class to a teacher, for one subject or for all of them. */
export function AssignTeacherForm({ schoolClass, onDone }: Props) {
  const terms = useSchoolTerms();
  const choices = useClassChoices(schoolClass.level);
  return (
    <WhenReady choices={choices}>
      {choices.teachers.length > 0 ? (
        <Fields classId={schoolClass.id} choices={choices} onDone={onDone} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Aucun {terms.teacher.toLowerCase()} n’a de compte dans l’établissement.{' '}
          <Link href={'/teachers' as Route} className="font-medium text-primary hover:underline">
            Ouvrir un compte
          </Link>
        </p>
      )}
    </WhenReady>
  );
}

interface FieldsProps {
  classId: string;
  choices: ClassChoices;
  onDone: () => void;
}

function Fields({ classId, choices, onDone }: FieldsProps) {
  const errorText = useErrorMessage();
  const { isKindergarten, teacher } = useSchoolTerms();
  const assign = useAssignTeacher(classId, onDone);
  const { register, handleSubmit, formState } = useForm<AssignmentValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: { teacherUserId: '', subject: '', isMainTeacher: false },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ subject, ...values }) =>
        assign.mutate({ ...values, ...(subject && { subject }) }),
      )}
      className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2"
    >
      <FormField label={teacher} error={formState.errors.teacherUserId?.message}>
        <select required className={SELECT} {...register('teacherUserId')}>
          <option value="">Choisir…</option>
          <TeacherOptions teachers={choices.teachers} />
        </select>
      </FormField>
      {!isKindergarten && (
        <FormField label="Matière">
          <select className={SELECT} {...register('subject')}>
            <option value="">Toutes les matières</option>
            <SubjectOptions subjects={choices.subjects} />
          </select>
        </FormField>
      )}
      <div className="space-y-3 sm:col-span-full">
        {choices.subjects.length === 0 && !isKindergarten && (
          <NoSubjectHint>{NO_SUBJECT}</NoSubjectHint>
        )}
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            {...register('isMainTeacher')}
          />
          {teacher} principal
        </label>
        {assign.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(assign.error)}
          </p>
        )}
        <Button type="submit" disabled={assign.isPending}>
          {assign.isPending ? 'Ajout…' : 'Ajouter'}
        </Button>
      </div>
    </form>
  );
}

function useAssignTeacher(classId: string, onDone: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assignment: NewClassTeacher) =>
      assignTeacher(requireToken(accessToken), classId, assignment),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      onDone();
    },
  });
}
