'use client';

import { PAGE_SIDE } from '@ecole-saas/shared';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';
import { readyToSend } from '@/lib/ui/resize-image';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, uploadToStorage } from './http';
import type { Page } from './page';

/**
 * Homework: given and followed by the teachers and the direction, read by the
 * parents. Mirrors apps/api/src/homework/homework.controller.ts.
 */
const BASE = '/api/homework';

export const SUBMISSION_STATUSES = ['PENDING', 'SUBMITTED', 'LATE'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const SUBMISSION_STATUS_BADGE: Record<SubmissionStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200',
  SUBMITTED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200',
  LATE: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-200',
};

export interface Homework {
  id: string;
  classId: string;
  className: string;
  subjectId?: string | null;
  subjectName?: string | null;
  title: string;
  instructions: string;
  attachmentUrl?: string | null;
  dueDate: string;
  createdById: string;
  /** How many pupils something was recorded for; 0 means that it is not followed yet. */
  submissionCount: number;
  submittedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface HomeworkSubmission {
  /** Empty when nothing was recorded for this pupil. */
  id: string;
  studentId: string;
  studentName: string;
  /** False for a pupil who handed something in, then left the class. */
  inClass: boolean;
  status: SubmissionStatus;
  submittedAt?: string | null;
  feedback?: string | null;
}

export interface HomeworkWithSubmissions {
  homework: Homework;
  submissions: HomeworkSubmission[];
}

export interface ChildHomework {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  subjectName?: string | null;
  title: string;
  instructions: string;
  attachmentUrl?: string | null;
  dueDate: string;
  status: SubmissionStatus;
  /** Whether the teacher recorded this status; when not, it only means "not known". */
  recorded: boolean;
}

export interface HomeworkInput {
  classId: string;
  subjectId?: string | null;
  title: string;
  instructions: string;
  attachmentUrl?: string | null;
  /** A day, `YYYY-MM-DD`. */
  dueDate: string;
}

export interface HomeworkFilters {
  classId?: string;
  page: number;
  pageSize: number;
}

// ─── Data layer ────────────────────────────────────────────────────────────

/** This year's classes first, then the last due first. */
export function listHomework(
  token: string,
  { classId, page, pageSize }: HomeworkFilters,
): Promise<Page<Homework>> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (classId) query.set('classId', classId);
  return apiGet(`${BASE}?${query}`, token);
}

export const createHomework = (token: string, input: HomeworkInput) =>
  apiPost<Homework>(BASE, token, input);

/** Only the fields given change; `null` removes the subject or the file. */
export const updateHomework = (token: string, id: string, changes: Partial<HomeworkInput>) =>
  apiPatch<Homework>(`${BASE}/${id}`, token, changes);

export const deleteHomework = (token: string, id: string) => apiDelete(`${BASE}/${id}`, token);

/** Sends the file that goes with a homework, and gives its address. */
export async function uploadHomeworkAttachment(token: string, file: File): Promise<string> {
  const attachment = await readyToSend(file, PAGE_SIDE);
  const { uploadUrl, finalUrl } = await apiPost<{ uploadUrl: string; finalUrl: string }>(
    `${BASE}/attachment-upload-url`,
    token,
    { contentType: attachment.type },
  );
  await uploadToStorage(uploadUrl, attachment);
  return finalUrl;
}

// ─── What each pupil handed in ───────────────────────────────────────────────

/** Everything about homework is stored in the cache under this key. */
export const HOMEWORK_KEY = ['homework'] as const;
export const HOMEWORK_LIST_KEY = [...HOMEWORK_KEY, 'list'] as const;
const detailKey = (id: string) => [...HOMEWORK_KEY, 'detail', id] as const;

export function useHomeworkDetail(id: string): UseResourceResult<HomeworkWithSubmissions> {
  return useResource(detailKey(id), (token) =>
    apiGet<HomeworkWithSubmissions>(`${BASE}/${id}`, token),
  );
}

export interface Recording {
  status: SubmissionStatus;
  /** Left out, the comment stays as it is; `null` removes it. */
  feedback?: string | null;
}

/**
 * Records where one pupil stands. Each pupil has their own: the teacher goes down
 * the class without waiting. For a same pupil, the last choice is the one that stays.
 */
export function useRecordSubmission(homeworkId: string, studentId: string) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `homework-${homeworkId}-${studentId}` },
    mutationFn: (recording: Recording) =>
      apiPut<HomeworkWithSubmissions>(`${BASE}/${homeworkId}/submissions`, requireToken(token), {
        studentId,
        ...recording,
      }),
    onSuccess: ({ submissions }) => {
      const recorded = submissions.find((line) => line.studentId === studentId);
      // Only this line: the answer may be older than what was recorded for another pupil.
      queryClient.setQueryData<HomeworkWithSubmissions>(
        detailKey(homeworkId),
        (known) =>
          known &&
          recorded && {
            ...known,
            submissions: known.submissions.map((line) =>
              line.studentId === studentId ? recorded : line,
            ),
          },
      );
      void queryClient.invalidateQueries({ queryKey: HOMEWORK_LIST_KEY });
    },
  });
}

// ─── What the parents read ───────────────────────────────────────────────────

const FAMILY_PAGE_SIZE = 20;

export function lineOfChild({ id, studentId }: ChildHomework): string {
  return `${id}-${studentId}`;
}

/**
 * The homework of the children of a parent, the last due first; `fetchNextPage`
 * adds the ones before. There are no page numbers: a homework given to two
 * children of the family makes two lines, so the total does not tell how many
 * pages there are.
 */
export function useFamilyHomework() {
  const token = useAuthStore((s) => s.accessToken);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const userId = useAuthStore((s) => s.user?.id);
  return useInfiniteQuery({
    queryKey: [...HOMEWORK_KEY, 'my-children', userId],
    queryFn: ({ pageParam }) =>
      apiGet<Page<ChildHomework>>(
        `${BASE}/my-children?page=${pageParam}&pageSize=${FAMILY_PAGE_SIZE}`,
        requireToken(token),
      ),
    initialPageParam: 1,
    getNextPageParam: ({ items, total }, pages) => {
      const received = pages.reduce((count, page) => count + page.items.length, 0);
      return items.length > 0 && received < total ? pages.length + 1 : null;
    },
    select: ({ pages }) => ({
      // A homework added between two pages pushes the last one of a page onto the next.
      items: [
        ...new Map(
          pages.flatMap(({ items }) => items).map((item) => [lineOfChild(item), item]),
        ).values(),
      ],
      total: pages.at(-1)?.total ?? 0,
    }),
    enabled: isHydrated && !!token,
  });
}
