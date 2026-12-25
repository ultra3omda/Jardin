'use client';

import { useTranslations } from 'next-intl';

import type { TimeSlot } from '@/lib/api/classes';

type WithTeacher = Pick<TimeSlot, 'teacher'>;

/** Only the direction is told of a closed account; for the others the lesson has nobody yet. */
export const hasLostTeacher = ({ teacher }: WithTeacher): boolean => teacher?.isActive === false;

/** Who gives a lesson, or that somebody else has to. */
export function LessonTeacher({ lesson }: { lesson: WithTeacher }) {
  const t = useTranslations('schedule');
  if (hasLostTeacher(lesson)) return <strong>{t('toReassign')}</strong>;
  const { teacher } = lesson;
  return teacher ? (
    <>
      {teacher.firstName} {teacher.lastName}
    </>
  ) : null;
}
