'use client';

import { whose } from '@ecole-saas/shared';
import { CalendarDays } from 'lucide-react';
import { useState } from 'react';

import { LessonTeacher } from '@/components/classes/lesson-teacher';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { getClass, type SchoolClass } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { Week } from './week';

/** The week of one class, among those of a school year. */
export function ClassWeek({ classes }: { classes: readonly SchoolClass[] }) {
  const t = useSchoolTexts('schedule');
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  const [chosenId, setChosenId] = useState<string | null>(null);
  const shown = classes.find(({ id }) => id === chosenId) ?? classes[0];

  if (!shown) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-8 w-8" aria-hidden="true" />}
        title={tClasses('none')}
        description={t('nothingLinked')}
      />
    );
  }
  return (
    <div className="space-y-4">
      <Select
        aria-label={tField('class')}
        value={shown.id}
        onChange={(event) => setChosenId(event.target.value)}
        boxClassName="sm:w-64"
      >
        {classes.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      <ClassLessons classId={shown.id} />
    </div>
  );
}

function ClassLessons({ classId }: { classId: string }) {
  const t = useSchoolTexts('schedule');
  // The direction fills the week on the page of the class.
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  const { data, isError, refetch } = useResource(['classes', 'detail', classId], (token) =>
    getClass(token, classId),
  );
  if (isError) return <ErrorRetry message={t('notLoaded')} onRetry={refetch} />;
  if (!data) return <TableSkeleton rows={6} cols={6} />;

  const lessons = data.timeSlots ?? [];
  if (lessons.length === 0) {
    return (
      <EmptyState
        illustration="semaine-vide"
        title={t('noLesson')}
        description={t('notFilled', whose(data.name))}
        action={isDirection ? { label: t('newLesson'), href: `/classes/${classId}` } : undefined}
      />
    );
  }
  return (
    <Week
      lessons={lessons}
      detailOf={(lesson) => lesson.teacher && <LessonTeacher lesson={lesson} />}
    />
  );
}
