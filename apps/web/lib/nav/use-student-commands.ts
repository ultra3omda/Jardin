'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { listStudents } from '@/lib/api/students';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { Command } from '@/lib/nav/commands';

const TYPING_PAUSE_MS = 200;
const MIN_LENGTH = 2;
const MAX_RESULTS = 5;

/** Where each role reads about a pupil. The platform team, which has no pupils, is not here. */
const PUPIL_PAGES: Partial<Record<UserRole, string>> = {
  SCHOOL_ADMIN: '/students',
  TEACHER: '/students',
  STAFF: '/students',
  PARENT: '/children',
};

export interface StudentCommands {
  results: Command[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
}

/** Pupils whose name matches, searched by the server once the person stops typing. */
export function useStudentCommands(query: string): StudentCommands {
  const token = useAuthStore((s) => s.accessToken);
  const role = useAuthStore((s) => s.user?.role);
  const t = useSchoolTexts('shell');
  const pupilPage = role && PUPIL_PAGES[role];
  const search = query.trim();
  const [settled, setSettled] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSettled(search), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const canSearch = Boolean(token && pupilPage) && search.length >= MIN_LENGTH;
  const isTyping = settled !== search;
  const { data, isFetching, isLoadingError, refetch } = useQuery({
    queryKey: ['students', 'search', settled],
    queryFn: () => listStudents(token as string, { search: settled, pageSize: MAX_RESULTS }),
    enabled: canSearch && !isTyping,
  });

  const found = canSearch && !isTyping ? (data?.items ?? []) : [];
  return {
    results: found.map(({ id, firstName, lastName }) => ({
      id: `student:${id}`,
      kind: 'goto',
      label: `${firstName} ${lastName}`,
      href: `${pupilPage}/${id}`,
      group: t('pages.students'),
    })),
    loading: canSearch && (isTyping || isFetching),
    failed: canSearch && !isTyping && isLoadingError && !isFetching,
    retry: () => void refetch(),
  };
}
