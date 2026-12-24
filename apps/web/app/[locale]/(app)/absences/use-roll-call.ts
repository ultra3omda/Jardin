'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import {
  getAttendanceSheet,
  saveAttendance,
  type AttendanceEntry,
  type AttendanceSheet,
  type SheetLine,
} from '@/lib/api/attendance';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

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
function withStored(
  sheet: AttendanceSheet,
  stored: Pick<SheetLine, 'studentId' | 'status' | 'notes'>[],
  by: string,
): AttendanceSheet {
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
  const token = useAuthStore((s) => s.accessToken);
  const authorName = useAuthStore((s) => (s.user ? `${s.user.firstName} ${s.user.lastName}` : ''));
  const queryClient = useQueryClient();
  const sheetId = `${classId}/${date}`;
  const queryKey = ['attendance', 'sheet', classId, date];
  const { data: sheet, ...loading } = useResource(queryKey, (bearer) =>
    getAttendanceSheet(bearer, classId, date),
  );

  // The marks carry the sheet they were made on: they never show on another one.
  const [draft, setDraft] = useState({ sheetId, marks: NO_MARKS });
  const marks = draft.sheetId === sheetId ? draft.marks : NO_MARKS;

  const saving = useMutation({
    // `_sheetId` tells which sheet a failure is about.
    mutationFn: async (_sheetId: string) => {
      const bearer = requireToken(token);
      const current = await getAttendanceSheet(bearer, classId, date);
      const entries = entriesToSave(sheet?.lines ?? [], current.lines, marks);
      const stored =
        entries.length > 0 ? await saveAttendance(bearer, { classId, date, entries }) : [];
      return withStored(current, stored, authorName);
    },
    onSuccess: (saved) => {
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
    loadError: loading.isError && !sheet ? loading.error : null,
    reload: loading.refetch,
    statusOf: (line: SheetLine): AttendanceStatus =>
      marks[line.studentId] ?? line.status ?? UNMARKED,
    mark,
    unsavedCount: Object.keys(marks).length,
    save: () => saving.mutate(sheetId),
    isSaving: saving.isPending,
    saveError: saving.isError && saving.variables === sheetId ? saving.error : null,
  };
}

export type RollCallState = ReturnType<typeof useRollCall>;
