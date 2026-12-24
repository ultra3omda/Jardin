'use client';

import { listTeachers } from '@/lib/api/staff';
import { useResource } from '@/lib/hooks/use-resource';
import { subjectsOfLevel } from '@/lib/school/subjects-of-level';
import { useSubjects } from '@/lib/school/use-subjects';

/** What the direction chooses from: the teachers of the school, the subjects of the level. */
export function useClassChoices(level: string) {
  const teachers = useResource(['teachers', 'all'], listTeachers);
  const subjects = useSubjects();
  return {
    isReady: teachers.data !== undefined && subjects.data !== undefined,
    isError: teachers.isError || subjects.isError,
    teachers: (teachers.data?.items ?? []).filter((teacher) => !teacher.deletedAt),
    subjects: subjectsOfLevel(subjects.data ?? [], level),
    refetch: () => {
      teachers.refetch();
      subjects.refetch();
    },
  };
}

export type ClassChoices = ReturnType<typeof useClassChoices>;
