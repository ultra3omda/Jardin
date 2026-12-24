import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { CLASSES_KEYS, createTimeSlot } from '@/lib/api/classes';
import { ApiError } from '@/lib/api/client';
import i18n from '@/lib/i18n';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const ROOM_TAKEN = 'ROOM_ALREADY_USED';

export interface LessonValues {
  day: string;
  start: string;
  end: string;
  subject: string;
  teacherUserId: string;
  room: string;
}
export type LessonErrors = Partial<Record<keyof LessonValues, string>>;

const FIRST_LESSON: LessonValues = {
  day: '1',
  start: '',
  end: '',
  subject: '',
  teacherUserId: '',
  room: '',
};

/** What is typed for the next lesson of a class, and what the school answers to it. */
export function useNewLesson(classId: string) {
  const qc = useQueryClient();
  const [values, setValues] = useState(FIRST_LESSON);
  const [errors, setErrors] = useState<LessonErrors>({});

  const add = useMutation({
    mutationFn: (allowRoomConflict: boolean) =>
      createTimeSlot(classId, {
        ...toLesson(values),
        ...(allowRoomConflict && { allowRoomConflict }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CLASSES_KEYS.all });
      // The lessons of a day are entered one after the other.
      setValues(({ day }) => ({ ...FIRST_LESSON, day }));
    },
  });

  function set<K extends keyof LessonValues>(field: K, value: LessonValues[K]) {
    setValues((typed) => ({ ...typed, [field]: value }));
    // The refusal was about the former values, and so was the offer to share the room.
    add.reset();
  }

  function submit(allowRoomConflict = false) {
    const found = errorsOf(values);
    setErrors(found);
    if (Object.keys(found).length === 0) add.mutate(allowRoomConflict);
  }

  return {
    values,
    errors,
    set,
    submit,
    isSending: add.isPending,
    refusal: add.error,
    isRoomTaken: add.error instanceof ApiError && add.error.code === ROOM_TAKEN,
  };
}

function errorsOf({ start, end, subject }: LessonValues): LessonErrors {
  const areTimes = TIME.test(start) && TIME.test(end);
  return {
    ...(!TIME.test(start) && { start: i18n.t('fields.writeTime') }),
    ...(!TIME.test(end) && { end: i18n.t('fields.writeTime') }),
    ...(areTimes && end <= start && { end: i18n.t('schedule.endsAfterStart') }),
    ...(!subject.trim() && { subject: i18n.t('schedule.toFillIn') }),
  };
}

function toLesson({ day, start, end, subject, teacherUserId, room }: LessonValues) {
  return {
    dayOfWeek: Number(day),
    periodStart: start,
    periodEnd: end,
    subject: subject.trim(),
    ...(teacherUserId && { teacherUserId }),
    ...(room.trim() && { room: room.trim() }),
  };
}
