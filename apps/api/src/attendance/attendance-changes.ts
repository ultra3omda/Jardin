import { AttendanceStatus, type Attendance, type Prisma } from '@prisma/client';

export type StoredLine = Pick<
  Attendance,
  'id' | 'studentId' | 'classId' | 'status' | 'notes' | 'recordedById'
>;

/** What one line of the sheet asks for. A note that is left out stays as it is; `null` removes it. */
export interface AskedLine {
  status?: AttendanceStatus;
  notes?: string | null;
}

/** What a correction replaces. The text of a note may be medical: it is only said to have changed. */
export type CorrectionTrace = Prisma.InputJsonObject & {
  studentId: string;
  from: AttendanceStatus;
  to: AttendanceStatus;
  previousAuthorId: string;
  noteChanged?: true;
  previousClassId?: string | null;
};

export interface Correction {
  data: { status?: AttendanceStatus; notes?: string | null; classId?: string | null };
  trace: CorrectionTrace;
}

export type AttendanceNotice = 'absence' | 'late' | 'correction';

function isAway(status: AttendanceStatus | null): boolean {
  return status === AttendanceStatus.ABSENT || status === AttendanceStatus.EXCUSED;
}

/**
 * What the parents must be told when a status changes, if anything. They hear
 * of an absence or a late arrival once, and again when it was corrected.
 */
export function noticeFor(
  from: AttendanceStatus | null,
  to: AttendanceStatus,
): AttendanceNotice | null {
  if (isAway(to)) return isAway(from) ? null : 'absence';
  if (isAway(from)) return 'correction';
  if (from === to) return null;
  if (to === AttendanceStatus.LATE) return 'late';
  return from === AttendanceStatus.LATE ? 'correction' : null;
}

/** An empty note is no note. */
export function cleanNote(note: string | null | undefined): string | null | undefined {
  return typeof note === 'string' ? note.trim() || null : note;
}

/** What to write so that the stored line says what was asked; null when it already does. */
export function compareWithStored(
  stored: StoredLine,
  asked: AskedLine,
  classId: string | null,
): Correction | null {
  const status = asked.status ?? stored.status;
  const notes = cleanNote(asked.notes);
  const isStatusChanged = status !== stored.status;
  const isNoteChanged = notes !== undefined && notes !== stored.notes;
  const isClassChanged = classId !== stored.classId;
  if (!isStatusChanged && !isNoteChanged && !isClassChanged) return null;

  return {
    data: {
      ...(isStatusChanged && { status }),
      ...(isNoteChanged && { notes }),
      ...(isClassChanged && { classId }),
    },
    trace: {
      studentId: stored.studentId,
      from: stored.status,
      to: status,
      previousAuthorId: stored.recordedById,
      ...(isNoteChanged && { noteChanged: true as const }),
      ...(isClassChanged && { previousClassId: stored.classId }),
    },
  };
}
