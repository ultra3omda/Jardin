import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';

/** A current pupil, as pickers and rosters need them. Never medical, address or parent data. */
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
 * A pupil enrolled on another device shows up within a minute. Those created,
 * edited or removed here show up at once: the forms refresh everything under 'students'.
 */
const DIRECTORY_STALE_MS = 60 * 1000;

/**
 * Every current pupil the account may see, sorted by name: one light download
 * shared by all the screens. Pass `enabled: false` while the list is not on screen.
 */
export function useStudentDirectory({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['students', 'directory'],
    queryFn: () => fetchApi<StudentDirectory>('/api/students/directory'),
    select: (directory) => directory.items,
    enabled,
    staleTime: DIRECTORY_STALE_MS,
  });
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
