'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { z } from 'zod';

import { NoSubjectHint } from '@/components/classes/no-subject-hint';
import { DAYS } from '@/components/classes/timetable-grid';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createTimeSlot, type NewTimeSlot, type SchoolClass } from '@/lib/api/classes';
import { ApiError } from '@/lib/api/http';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { NO_SUBJECT, SELECT, SubjectOptions, TeacherOptions, WhenReady } from './class-choices';
import { useClassChoices, type ClassChoices } from './use-class-choices';

const MISSING = 'À renseigner.';
const MAX_SUBJECT_LENGTH = 80;
const MAX_ROOM_LENGTH = 50;
const ROOM_TAKEN = 'ROOM_ALREADY_USED';

const lessonSchema = z
  .object({
    dayOfWeek: z.coerce.number(),
    periodStart: z.string().min(1, MISSING),
    periodEnd: z.string().min(1, MISSING),
    subject: z.string().trim().min(1, MISSING).max(MAX_SUBJECT_LENGTH),
    teacherUserId: z.string(),
    room: z.string().trim().max(MAX_ROOM_LENGTH),
  })
  .refine(({ periodStart, periodEnd }) => periodStart < periodEnd, {
    path: ['periodEnd'],
    message: 'La fin doit venir après le début.',
  });
type LessonValues = z.infer<typeof lessonSchema>;

const FIRST_LESSON: LessonValues = {
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: '',
  teacherUserId: '',
  room: '',
};

interface Props {
  schoolClass: SchoolClass;
  onDone: () => void;
}

/** Adds a lesson to the timetable of a class. */
export function LessonForm({ schoolClass, onDone }: Props) {
  const choices = useClassChoices(schoolClass.level);
  return (
    <WhenReady choices={choices}>
      <Fields classId={schoolClass.id} choices={choices} onDone={onDone} />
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
  const terms = useSchoolTerms();
  const add = useAddLesson(classId, onDone);
  const { register, handleSubmit, formState } = useForm<LessonValues>({
    resolver: zodResolver(lessonSchema),
    defaultValues: FIRST_LESSON,
  });
  const { errors } = formState;
  const submit = (options?: Pick<NewTimeSlot, 'allowRoomConflict'>) =>
    handleSubmit((values) => add.mutate({ ...toLesson(values), ...options }));
  const isRoomTaken = add.error instanceof ApiError && add.error.code === ROOM_TAKEN;

  return (
    <form
      noValidate
      onSubmit={submit()}
      className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <FormField label="Jour">
        <select className={SELECT} {...register('dayOfWeek')}>
          {DAYS.map((day, index) => (
            <option key={day} value={index + 1}>
              {day}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Début" error={errors.periodStart?.message}>
        <Input type="time" required {...register('periodStart')} />
      </FormField>
      <FormField label="Fin" error={errors.periodEnd?.message}>
        <Input type="time" required {...register('periodEnd')} />
      </FormField>
      <SubjectField
        subjects={choices.subjects}
        error={errors.subject?.message}
        field={register('subject')}
      />
      <FormField label={terms.teacher}>
        <select className={SELECT} {...register('teacherUserId')}>
          <option value="">Personne pour le moment</option>
          <TeacherOptions teachers={choices.teachers} />
        </select>
      </FormField>
      <FormField label="Salle" error={errors.room?.message}>
        <Input maxLength={MAX_ROOM_LENGTH} placeholder="Salle 12" {...register('room')} />
      </FormField>
      <div className="space-y-3 sm:col-span-full">
        {choices.subjects.length === 0 && !terms.isKindergarten && (
          <NoSubjectHint>{NO_SUBJECT}</NoSubjectHint>
        )}
        {add.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(add.error)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? 'Ajout…' : 'Ajouter le cours'}
          </Button>
          {isRoomTaken && (
            <Button
              type="button"
              variant="outline"
              disabled={add.isPending}
              onClick={submit({ allowRoomConflict: true })}
            >
              Partager la salle
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

interface SubjectFieldProps extends Pick<ClassChoices, 'subjects'> {
  field: UseFormRegisterReturn;
  error?: string;
}

/** A nursery has activities rather than subjects: they are written as the school calls them. */
function SubjectField({ subjects, field, error }: SubjectFieldProps) {
  const { isKindergarten } = useSchoolTerms();
  const suggestions = useId();
  if (!isKindergarten) {
    return (
      <FormField label="Matière" error={error}>
        <select required className={SELECT} {...field}>
          <option value="">Choisir…</option>
          <SubjectOptions subjects={subjects} />
        </select>
      </FormField>
    );
  }
  return (
    <>
      <FormField label="Activité" error={error}>
        <Input
          required
          list={suggestions}
          maxLength={MAX_SUBJECT_LENGTH}
          placeholder="Motricité"
          {...field}
        />
      </FormField>
      <datalist id={suggestions}>
        {subjects.map(({ id, name }) => (
          <option key={id} value={name} />
        ))}
      </datalist>
    </>
  );
}

function toLesson({ teacherUserId, room, ...lesson }: LessonValues): NewTimeSlot {
  return { ...lesson, ...(teacherUserId && { teacherUserId }), ...(room && { room }) };
}

function useAddLesson(classId: string, onDone: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lesson: NewTimeSlot) => createTimeSlot(requireToken(accessToken), classId, lesson),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      onDone();
    },
  });
}
