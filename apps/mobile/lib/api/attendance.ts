import { fetchApi } from './client';

/**
 * Lot 2 — Présences (mobile). Pointage journalier par classe (admin + enseignant).
 * Miroir de apps/api/src/attendance/attendance.controller.ts.
 */

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classId: string | null;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
  recordedById: string;
}

export interface AttendanceEntryInput {
  studentId: string;
  status: AttendanceStatus;
  notes?: string;
}

interface ListAttendanceResponse {
  items: AttendanceRecord[];
  total: number;
}

export function fetchAttendance(classId: string, date: string): Promise<ListAttendanceResponse> {
  const qs = new URLSearchParams({ classId, date });
  return fetchApi(`/api/attendance?${qs.toString()}`);
}

export function saveAttendanceBulk(
  classId: string,
  date: string,
  entries: AttendanceEntryInput[],
): Promise<AttendanceRecord[]> {
  return fetchApi('/api/attendance/bulk', {
    method: 'POST',
    body: JSON.stringify({ classId, date, entries }),
  });
}
