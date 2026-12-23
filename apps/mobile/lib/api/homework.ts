import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from './client';
import { usePagedList } from './paged-list';
import { pickAndUpload } from './pick-and-upload';

/**
 * Homework: given and followed by the teachers, read by the parents.
 * Mirrors apps/api/src/homework/homework.controller.ts.
 */
export type SubmissionStatus = 'PENDING' | 'SUBMITTED' | 'LATE';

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

export interface CreateHomeworkInput {
  classId: string;
  subjectId?: string;
  title: string;
  instructions: string;
  attachmentUrl?: string;
  dueDate: string;
}

/** Everything about homework is stored in the cache under this key. */
export const HOMEWORK_KEY = ['homework'] as const;

const LIST_KEY = [...HOMEWORK_KEY, 'list'] as const;
const detailKey = (id: string) => [...HOMEWORK_KEY, 'detail', id] as const;

/** The homework of the classes the caller follows, the last due first. */
export function useHomeworkList(classId?: string) {
  return usePagedList<Homework>(LIST_KEY, '/api/homework', { filters: { classId } });
}

/** The homework of the children of a parent: one line for each child who has it. */
export function useChildrenHomework() {
  return usePagedList<ChildHomework>(
    [...HOMEWORK_KEY, 'my-children'],
    '/api/homework/my-children',
    {
      idOf: lineOfChild,
    },
  );
}

export function lineOfChild({ id, studentId }: ChildHomework): string {
  return `${id}-${studentId}`;
}

export function useHomeworkDetail(id: string) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: () => fetchApi<HomeworkWithSubmissions>(`/api/homework/${id}`),
    enabled: !!id,
  });
}

export function createHomework(input: CreateHomeworkInput): Promise<Homework> {
  return fetchApi('/api/homework', { method: 'POST', body: JSON.stringify(input) });
}

/**
 * Records where one pupil stands. Each pupil has their own: the teacher goes down
 * the class without waiting. For a same pupil, the last choice is the one that stays.
 */
export function useRecordStatus(homeworkId: string, studentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `homework-${homeworkId}-${studentId}` },
    mutationFn: (status: SubmissionStatus) =>
      fetchApi<HomeworkWithSubmissions>(`/api/homework/${homeworkId}/submissions`, {
        method: 'PUT',
        body: JSON.stringify({ studentId, status }),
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
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    },
  });
}

/** Web build only: `null` when nothing was chosen, and on a phone app. */
export function pickAndUploadAttachment(): Promise<string | null> {
  return pickAndUpload({
    slotPath: '/api/homework/attachment-upload-url',
    accept: 'image/png,image/jpeg,image/webp,application/pdf',
    failure: "La pièce jointe n'a pas été envoyée. Réessayez.",
  });
}

const STATUS_LABEL: Record<SubmissionStatus, string> = {
  PENDING: 'À rendre',
  SUBMITTED: 'Rendu',
  LATE: 'En retard',
};

export function submissionLabel(status: SubmissionStatus): string {
  return STATUS_LABEL[status];
}
