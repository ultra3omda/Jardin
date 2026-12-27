'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { NoSubjectHint } from '@/components/classes/no-subject-hint';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Link } from '@/i18n/routing';
import { assignTeacher, type NewClassTeacher, type SchoolClass } from '@/lib/api/classes';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { SubjectOptions, TeacherOptions, WhenReady } from './class-choices';
import { useClassChoices, type ClassChoices } from './use-class-choices';

const assignmentSchema = z.object({
  teacherUserId: z.string().min(1),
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
  const t = useSchoolTexts('classes');
  const choices = useClassChoices(schoolClass.level);
  return (
    <WhenReady choices={choices}>
      {choices.teachers.length > 0 ? (
        <Fields classId={schoolClass.id} choices={choices} onDone={onDone} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('noTeacherAccount')}{' '}
          <Link
            href={'/teachers' as Route}
            className="font-semibold text-primary underline underline-offset-2"
          >
            {t('openAccount')}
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
  const t = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const errorText = useErrorMessage();
  const isKindergarten = useIsKindergarten();
  const assign = useAssignTeacher(classId, onDone);
  const { register, handleSubmit, formState } = useForm<AssignmentValues>({
    resolver: useSchemaResolver(assignmentSchema),
    defaultValues: { teacherUserId: '', subject: '', isMainTeacher: false },
  });

  return (
    <Surface asChild className="grid gap-4 sm:grid-cols-2">
      <form
        noValidate
        onSubmit={handleSubmit(({ subject, ...values }) =>
          assign.mutate({ ...values, ...(subject && { subject }) }),
        )}
      >
        <FormField label={tField('teacher')} error={formState.errors.teacherUserId?.message}>
          <Select required {...register('teacherUserId')}>
            <option value="">{tCommon('choose')}</option>
            <TeacherOptions teachers={choices.teachers} />
          </Select>
        </FormField>
        {!isKindergarten && (
          <FormField label={tField('subject')}>
            <Select {...register('subject')}>
              <option value="">{tField('allSubjects')}</option>
              <SubjectOptions subjects={choices.subjects} />
            </Select>
          </FormField>
        )}
        <div className="space-y-3 sm:col-span-full">
          {choices.subjects.length === 0 && !isKindergarten && (
            <NoSubjectHint>{t('noSubject')}</NoSubjectHint>
          )}
          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              {...register('isMainTeacher')}
            />
            {t('mainTeacher')}
          </label>
          {assign.error && (
            <p role="alert" className="text-sm text-negative">
              {errorText(assign.error)}
            </p>
          )}
          <Button type="submit" loading={assign.isPending}>
            {tCommon('add')}
          </Button>
        </div>
      </form>
    </Surface>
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
