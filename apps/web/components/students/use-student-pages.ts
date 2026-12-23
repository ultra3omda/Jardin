'use client';

import { useCallback, useEffect, useState } from 'react';

import { listStudents, type StudentListStatus, type StudentSummary } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';

/** Longest search the API accepts. */
export const MAX_SEARCH_LENGTH = 100;
const PAGE_SIZE = 25;
const SEARCH_DELAY_MS = 300;

/** Whom the list shows. */
export interface StudentFilter {
  search: string;
  /** The id of a class, `WITHOUT_CLASS`, or an empty string for the whole school. */
  classId: string;
  status: StudentListStatus;
}

const WHOLE_SCHOOL: StudentFilter = { search: '', classId: '', status: 'ACTIVE' };
const NO_STUDENTS: StudentSummary[] = [];

export interface StudentPages {
  students: StudentSummary[];
  /** Pupils that match, on every page. */
  total: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  filter: StudentFilter;
  /** Changes whom the list shows, and starts again from its first page. */
  narrow: (change: Partial<StudentFilter>) => void;
  /** What is being typed; it reaches the filter once the typing stops. */
  typed: string;
  setTyped: (text: string) => void;
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
}

/** The pupils of the school one page at a time, searched and filtered by the API. */
export function useStudentPages(): StudentPages {
  const [typed, setTyped] = useState('');
  const [filter, setFilter] = useState(WHOLE_SCHOOL);
  const [page, setPage] = useState(1);

  const narrow = useCallback((change: Partial<StudentFilter>) => {
    setFilter((current) => ({ ...current, ...change }));
    setPage(1);
  }, []);

  const search = typed.trim();
  useEffect(() => {
    if (search === filter.search) return;
    const timer = setTimeout(() => narrow({ search }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search, filter.search, narrow]);

  const { data, isLoading, isError, refetch } = useResource(
    ['students', 'list', filter, page],
    (token) =>
      listStudents(token, {
        page,
        pageSize: PAGE_SIZE,
        search: filter.search || undefined,
        classId: filter.classId || undefined,
        // Left out for the pupils of today: a parent then also gets a child who left.
        status: filter.status === 'ACTIVE' ? undefined : filter.status,
      }),
  );
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // The last page disappears when its pupils are archived.
  useEffect(() => {
    if (data && page > totalPages) setPage(totalPages);
  }, [data, page, totalPages]);

  return {
    students: data?.items ?? NO_STUDENTS,
    total,
    isLoading,
    isError,
    refetch,
    filter,
    narrow,
    typed,
    setTyped,
    page,
    totalPages,
    setPage,
  };
}
