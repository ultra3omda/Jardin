'use client';

import { schoolYearOf } from '@ecole-saas/shared';

import type { ListClassesResponse } from '@/lib/api/classes';
import { apiGet } from '@/lib/api/http';
import { useStudentDirectory, type StudentDirectoryEntry } from '@/lib/api/student-directory';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

/** The classes of the teacher who asks, in one school year. */
function listOwnClasses(token: string, schoolYear: string): Promise<ListClassesResponse> {
  return apiGet(`/api/classes?${new URLSearchParams({ mine: 'true', schoolYear })}`, token);
}

/**
 * The children somebody answers for on a day: those of their classes of that school year for a
 * teacher, who may see the others without being asked anything about them, and all of them for
 * the direction.
 */
export function useChildrenInCharge(day: string): UseResourceResult<StudentDirectoryEntry[]> {
  const userId = useAuthStore((s) => s.user?.id);
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const schoolYear = schoolYearOf(day);
  const everyone = useStudentDirectory();
  const own = useResource(
    ['classes', 'own', userId, schoolYear],
    (token) => listOwnClasses(token, schoolYear),
    { enabled: isTeacher },
  );
  if (!isTeacher) return everyone;

  const classIds = own.data && new Set(own.data.items.map(({ id }) => id));
  return {
    data:
      classIds && everyone.data?.filter(({ classId }) => classId !== null && classIds.has(classId)),
    isLoading: everyone.isLoading || own.isLoading,
    isError: everyone.isError || own.isError,
    error: everyone.error ?? own.error,
    refetch: () => {
      everyone.refetch();
      own.refetch();
    },
  };
}
