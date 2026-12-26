import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useAuthStore } from '@/lib/auth/store';
import { fetchApi } from './client';
import { usePagedList } from './paged-list';

/**
 * Roll call of a class for a day (direction and teachers), and what it said of
 * their children to the parents.
 * Mirrors apps/api/src/attendance/attendance.controller.ts.
 */

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

/**
 * In the order a touch moves a pupil through them. What each one looks like is said once, for
 * the site and the app: `StatusChip domain="attendance"` (status-roles.ts of @ecole-saas/shared).
 */
export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'PRESENT',
  'LATE',
  'ABSENT',
  'EXCUSED',
];

/** A day recorded for a child, as their parents read it. */
export interface RecordedDay {
  id: string;
  studentName: string;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
}

/** The children of the parent only, the last days first. */
export const useChildrenAttendance = () =>
  usePagedList<RecordedDay>(['attendance', 'children'], '/api/attendance/my-children');

export interface SheetLine {
  studentId: string;
  firstName: string;
  lastName: string;
  /** `null`: nobody has recorded this pupil that day. */
  status: AttendanceStatus | null;
  notes: string | null;
  /** The other class this pupil was recorded in that day: the line is corrected there. */
  recordedIn: { classId: string; name: string; schoolYear: string } | null;
}

export interface AttendanceSheet {
  classId: string;
  className: string;
  date: string;
  /** Last change of the sheet, `null` when it was never saved. */
  lastSaved: { at: string; by: string } | null;
  lines: SheetLine[];
}

export interface AttendanceEntry {
  studentId: string;
  status: AttendanceStatus;
}

type StoredLine = Pick<SheetLine, 'studentId' | 'status' | 'notes'>;

export function fetchAttendanceSheet(classId: string, date: string): Promise<AttendanceSheet> {
  const qs = new URLSearchParams({ classId, date });
  return fetchApi(`/api/attendance/sheet?${qs.toString()}`);
}

/** Saves these lines, and only them. A note is kept as long as none is sent. */
export function saveAttendanceBulk(
  classId: string,
  date: string,
  entries: AttendanceEntry[],
): Promise<StoredLine[]> {
  return fetchApi('/api/attendance/bulk', {
    method: 'POST',
    body: JSON.stringify({ classId, date, entries }),
  });
}

/** What the teacher changed on the screen and has not saved yet, by pupil. */
type Marks = Record<string, AttendanceStatus>;

/** The roll is called by naming the absent ones: whoever is not marked is there. */
const UNMARKED: AttendanceStatus = 'PRESENT';

const NO_MARKS: Marks = {};

/**
 * Only what the teacher decided: the lines they changed and, among those they
 * have seen, the ones nobody has recorded. The other lines are left as somebody
 * else may have corrected them since the sheet was opened.
 */
function entriesToSave(seen: SheetLine[], current: SheetLine[], marks: Marks): AttendanceEntry[] {
  const seenIds = new Set(seen.map((line) => line.studentId));
  return current
    .filter(({ studentId, recordedIn }) => seenIds.has(studentId) && !recordedIn)
    .filter(({ studentId, status }) => studentId in marks || status === null)
    .map(({ studentId }) => ({ studentId, status: marks[studentId] ?? UNMARKED }));
}

/** The sheet once these lines are stored, without asking for it again. */
function withStored(sheet: AttendanceSheet, stored: StoredLine[], by: string): AttendanceSheet {
  if (stored.length === 0) return sheet;
  const storedOf = new Map(stored.map((line) => [line.studentId, line]));
  return {
    ...sheet,
    lastSaved: { at: new Date().toISOString(), by },
    lines: sheet.lines.map((line) => {
      const { status, notes } = storedOf.get(line.studentId) ?? line;
      return { ...line, status, notes };
    }),
  };
}

/** The roll call of a class for a day: what is stored, and what is only on the screen. */
export function useRollCall(classId: string, date: string) {
  const authorName = useAuthStore((s) => (s.user ? `${s.user.firstName} ${s.user.lastName}` : ''));
  const queryClient = useQueryClient();
  const sheetId = `${classId}/${date}`;
  const queryKey = ['attendance', 'sheet', classId, date];
  const { data: sheet, ...loading } = useQuery({
    queryKey,
    queryFn: () => fetchAttendanceSheet(classId, date),
    // Somebody else may have saved it since the last time.
    staleTime: 0,
  });

  // The marks carry the sheet they were made on: they never show on another one.
  const [draft, setDraft] = useState({ sheetId, marks: NO_MARKS });
  const marks = draft.sheetId === sheetId ? draft.marks : NO_MARKS;

  const saving = useMutation({
    // `_sheetId` tells which sheet a failure is about.
    mutationFn: async (_sheetId: string) => {
      const current = await fetchAttendanceSheet(classId, date);
      const entries = entriesToSave(sheet?.lines ?? [], current.lines, marks);
      const stored = entries.length > 0 ? await saveAttendanceBulk(classId, date, entries) : [];
      return { saved: withStored(current, stored, authorName), sentCount: entries.length };
    },
    onSuccess: ({ saved }) => {
      // A reading of the sheet still on its way (the list pulled down, the app back in front) was
      // written before the save: answered after it, it would bring back the sheet of before.
      void queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, saved);
      setDraft({ sheetId, marks: NO_MARKS });
    },
  });

  function mark({ studentId, status: stored }: SheetLine, status: AttendanceStatus) {
    const { [studentId]: _previous, ...others } = marks;
    const isAsStored = status === stored;
    setDraft({ sheetId, marks: isAsStored ? others : { ...others, [studentId]: status } });
  }

  return {
    sheet,
    isLoading: loading.isLoading,
    reload: loading.refetch,
    statusOf: (line: SheetLine): AttendanceStatus =>
      marks[line.studentId] ?? line.status ?? UNMARKED,
    mark,
    unsavedCount: Object.keys(marks).length,
    /**
     * `onSaved` is told how many lines were sent, once the sheet is stored: none when there was
     * nothing to save. It is not called when the school refuses.
     */
    save: (onSaved?: (sentCount: number) => void) =>
      saving.mutate(sheetId, { onSuccess: ({ sentCount }) => onSaved?.(sentCount) }),
    isSaving: saving.isPending,
    saveError: saving.isError && saving.variables === sheetId ? saving.error : null,
  };
}

export type RollCallState = ReturnType<typeof useRollCall>;
