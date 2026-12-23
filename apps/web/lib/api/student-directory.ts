'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { UseResourceResult } from '@/lib/hooks/use-resource';
import { apiGet } from './http';

/** A current pupil, as pickers, rosters and tables need them. Never medical, address or parent data. */
export interface StudentDirectoryEntry {
  id: string;
  firstName: string;
  lastName: string;
  classId: string | null;
  className: string | null;
  photoUrl: string | null;
}

interface StudentDirectory {
  items: StudentDirectoryEntry[];
  total: number;
  /** Set when the school is beyond the safety limit of the API: `items` is incomplete. */
  truncated?: boolean;
}

/**
 * Long enough to go from screen to screen without asking again, short enough for
 * a pupil just created or imported to show up: those screens do not refresh this.
 */
const DIRECTORY_STALE_MS = 60 * 1000;

/**
 * Every current pupil the account may see, sorted by name. One light download
 * shared by all the screens of the tab; `classId` narrows it without a request.
 * Pass `enabled: false` while the screen is not ready for it (no class chosen).
 */
export function useStudentDirectory({
  classId,
  enabled = true,
}: { classId?: string; enabled?: boolean } = {}): UseResourceResult<StudentDirectoryEntry[]> {
  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.user?.id);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isActive = enabled && isHydrated && !!accessToken;

  const query = useQuery({
    // Under 'students', the prefix refreshed when a pupil is edited or removed.
    // Per account: this cache can outlive a session when someone else signs in on the same tab.
    queryKey: ['students', 'directory', userId],
    queryFn: () => apiGet<StudentDirectory>('/api/students/directory', accessToken as string),
    select: ({ items }) => (classId ? items.filter((s) => s.classId === classId) : items),
    enabled: isActive,
    staleTime: DIRECTORY_STALE_MS,
  });

  return {
    data: isActive ? query.data : undefined,
    isLoading: !isHydrated || (isActive && query.isPending),
    isError: query.isError,
    error: query.error,
    refetch: () => void query.refetch(),
  };
}

/** Turns a pupil id into a name to display, for tables whose rows only carry the id. */
export function useStudentNames(): (studentId: string) => string {
  const { data, isError } = useStudentDirectory();
  const names = useMemo(
    () => data && new Map(data.map((s) => [s.id, `${s.firstName} ${s.lastName}`])),
    [data],
  );

  return (studentId) => {
    if (names) return names.get(studentId) ?? 'Ancien élève';
    return isError ? 'Nom indisponible' : '…';
  };
}

/** Accents of Latin letters, then the hamza and vowel marks of Arabic, once decomposed (NFD). */
const COMBINING_MARKS = /[\u0300-\u036f\u064b-\u065f\u0670]/g;

function fold(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

/** The pupils whose name contains every typed word, whatever the order, the accents and the case. */
export function searchStudents(
  students: StudentDirectoryEntry[],
  typed: string,
): StudentDirectoryEntry[] {
  const words = fold(typed).split(/\s+/);
  return students.filter((s) => {
    const name = fold(`${s.firstName} ${s.lastName}`);
    return words.every((word) => name.includes(word));
  });
}
