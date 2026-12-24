'use client';

import { CalendarDays } from 'lucide-react';
import { useState } from 'react';

import { LessonTeacher } from '@/components/classes/lesson-teacher';
import { TimetableGrid } from '@/components/classes/timetable-grid';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { getClass, type SchoolClass } from '@/lib/api/classes';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

/** The week of one class, among those of a school year. */
export function ClassWeek({ classes }: { classes: readonly SchoolClass[] }) {
  const terms = useSchoolTerms();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const shown = classes.find(({ id }) => id === chosenId) ?? classes[0];

  if (!shown) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-8 w-8" aria-hidden="true" />}
        title={terms.isKindergarten ? 'Aucun groupe' : 'Aucune classe'}
        description="Rien n’est rattaché à votre compte pour cette année scolaire."
      />
    );
  }
  return (
    <div className="space-y-4">
      <select
        aria-label={terms.class}
        value={shown.id}
        onChange={(event) => setChosenId(event.target.value)}
        className="h-10 rounded-md border border-input bg-background px-3 text-sm"
      >
        {classes.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <Week classId={shown.id} />
    </div>
  );
}

function Week({ classId }: { classId: string }) {
  const { data, isError, refetch } = useResource(['classes', 'detail', classId], (token) =>
    getClass(token, classId),
  );
  if (isError) {
    return <ErrorRetry message="Impossible de charger l’emploi du temps." onRetry={refetch} />;
  }
  if (!data) return <TableSkeleton rows={6} cols={6} />;

  const lessons = data.timeSlots ?? [];
  if (lessons.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-8 w-8" aria-hidden="true" />}
        title="Aucun cours"
        description={`L’emploi du temps de ${data.name} n’est pas encore rempli.`}
      />
    );
  }
  return (
    <TimetableGrid
      lessons={lessons}
      detailOf={(lesson) => lesson.teacher && <LessonTeacher lesson={lesson} />}
    />
  );
}
