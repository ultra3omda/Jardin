'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { z } from 'zod';

import { NoSubjectHint } from '@/components/classes/no-subject-hint';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { createTimeSlot, type NewTimeSlot, type SchoolClass } from '@/lib/api/classes';
import { ApiError } from '@/lib/api/http';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';
import { say } from '@/lib/validation/say';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { SubjectOptions, TeacherOptions, WhenReady } from './class-choices';
import { useClassChoices, type ClassChoices } from './use-class-choices';

/** From Monday to Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 7];
const MAX_SUBJECT_LENGTH = 80;
const MAX_ROOM_LENGTH = 50;
const ROOM_TAKEN = 'ROOM_ALREADY_USED';

const lessonSchema = z
  .object({
    dayOfWeek: z.coerce.number(),
    periodStart: z.string().min(1),
    periodEnd: z.string().min(1),
    subject: z.string().trim().min(1).max(MAX_SUBJECT_LENGTH),
    teacherUserId: z.string(),
    room: z.string().trim().max(MAX_ROOM_LENGTH),
  })
  .refine(({ periodStart, periodEnd }) => periodStart < periodEnd, {
    path: ['periodEnd'],
    ...say('endBeforeStart'),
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
  const t = useSchoolTexts('schedule');
  const tClasses = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const errorText = useErrorMessage();
  const { weekdayTitle } = useFormats();
  const isKindergarten = useIsKindergarten();
  const add = useAddLesson(classId, onDone);
  const { register, handleSubmit, formState } = useForm<LessonValues>({
    resolver: useSchemaResolver(lessonSchema),
    defaultValues: FIRST_LESSON,
  });
  const { errors } = formState;
  const submit = (options?: Pick<NewTimeSlot, 'allowRoomConflict'>) =>
    handleSubmit((values) => add.mutate({ ...toLesson(values), ...options }));
  const isRoomTaken = add.error instanceof ApiError && add.error.code === ROOM_TAKEN;

  return (
    <Surface asChild className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <form noValidate onSubmit={submit()}>
        <FormField label={tField('day')}>
          <Select {...register('dayOfWeek')}>
            {WEEK.map((dayOfWeek) => (
              <option key={dayOfWeek} value={dayOfWeek}>
                {weekdayTitle(dayOfWeek)}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={tField('start')} error={errors.periodStart?.message}>
          <Input type="time" required {...register('periodStart')} />
        </FormField>
        <FormField label={tField('end')} error={errors.periodEnd?.message}>
          <Input type="time" required {...register('periodEnd')} />
        </FormField>
        <SubjectField
          subjects={choices.subjects}
          error={errors.subject?.message}
          field={register('subject')}
        />
        <FormField label={tField('teacher')}>
          <Select {...register('teacherUserId')}>
            <option value="">{t('nobodyYet')}</option>
            <TeacherOptions teachers={choices.teachers} />
          </Select>
        </FormField>
        <FormField label={tField('room')} error={errors.room?.message}>
          <Input maxLength={MAX_ROOM_LENGTH} placeholder={t('roomExample')} {...register('room')} />
        </FormField>
        <div className="space-y-3 sm:col-span-full">
          {choices.subjects.length === 0 && !isKindergarten && (
            <NoSubjectHint>{tClasses('noSubject')}</NoSubjectHint>
          )}
          {add.error && (
            <p role="alert" className="text-sm text-negative">
              {errorText(add.error)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={add.isPending}>
              {t('addLesson')}
            </Button>
            {isRoomTaken && (
              <Button
                type="button"
                variant="outline"
                disabled={add.isPending}
                onClick={submit({ allowRoomConflict: true })}
              >
                {t('shareRoom')}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Surface>
  );
}

interface SubjectFieldProps extends Pick<ClassChoices, 'subjects'> {
  field: UseFormRegisterReturn;
  error?: string;
}

/** A nursery has activities rather than subjects: they are written as the school calls them. */
function SubjectField({ subjects, field, error }: SubjectFieldProps) {
  const t = useTranslations('schedule');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const isKindergarten = useIsKindergarten();
  const suggestions = useId();
  if (!isKindergarten) {
    return (
      <FormField label={tField('subject')} error={error}>
        <Select required {...field}>
          <option value="">{tCommon('choose')}</option>
          <SubjectOptions subjects={subjects} />
        </Select>
      </FormField>
    );
  }
  return (
    <>
      <FormField label={t('activity')} error={error}>
        <Input
          required
          list={suggestions}
          maxLength={MAX_SUBJECT_LENGTH}
          placeholder={t('activityExample')}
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
