'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { hasLostTeacher, LessonTeacher } from '@/components/classes/lesson-teacher';
import { TimetableGrid } from '@/components/classes/timetable-grid';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { Notice } from '@/components/ui/notice';
import { deleteTimeSlot, type SchoolClass, type TimeSlot } from '@/lib/api/classes';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { LessonForm } from './lesson-form';
import { Section } from './section';

interface Props {
  schoolClass: SchoolClass;
  canManage: boolean;
}

/** The week of the class, and how to change it. */
export function ClassTimetable({ schoolClass, canManage }: Props) {
  const t = useSchoolTexts('schedule');
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<TimeSlot | null>(null);
  const lessons = schoolClass.timeSlots ?? [];
  const orphans = lessons.filter(hasLostTeacher).length;
  const form = {
    isOpen: isAdding,
    label: t('newLesson'),
    onToggle: () => setIsAdding(!isAdding),
  };

  return (
    <Section title={t('title')} form={canManage ? form : undefined}>
      {isAdding && <LessonForm schoolClass={schoolClass} onDone={() => setIsAdding(false)} />}
      {orphans > 0 && (
        // It was there with the page: nothing to interrupt a screen reader for.
        <Notice role="caution" announce={false}>
          {t('reassignCount', { count: orphans })}
        </Notice>
      )}
      {lessons.length === 0 ? (
        <p className="text-base text-muted-foreground">{t('noLessonYet')}</p>
      ) : (
        <TimetableGrid
          lessons={lessons}
          detailOf={(lesson) => lesson.teacher && <LessonTeacher lesson={lesson} />}
          onRemove={canManage ? setRemoving : undefined}
        />
      )}
      {removing && <LessonRemoval lesson={removing} onClose={() => setRemoving(null)} />}
    </Section>
  );
}

function LessonRemoval({ lesson, onClose }: { lesson: TimeSlot; onClose: () => void }) {
  const t = useSchoolTexts('schedule');
  const tCommon = useTranslations('common');
  const { weekday } = useFormats();
  const { id, subject, dayOfWeek, periodStart: start, periodEnd: end } = lesson;
  return (
    <ConfirmAction
      title={t('removeQuestion')}
      description={t('removeText', { subject, day: weekday(dayOfWeek), start, end })}
      confirmLabel={tCommon('delete')}
      destructive
      action={(token) => deleteTimeSlot(token, id)}
      refresh={['classes']}
      done={t('removed')}
      onClose={onClose}
    />
  );
}
