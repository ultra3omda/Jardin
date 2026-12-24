'use client';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import { apiGet, apiPost } from './http';

const BASE = '/api/attendance';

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

/** The roll call of a class for a day. */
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

export interface MyChildAttendance {
  studentId: string;
  studentName: string;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
}

export const HISTORY_PAGE_SIZE = 60;

export function getAttendanceSheet(
  token: string,
  classId: string,
  date: string,
): Promise<AttendanceSheet> {
  return apiGet(`${BASE}/sheet?${new URLSearchParams({ classId, date })}`, token);
}

/** Saves these lines, and only them. A note is kept as long as none is sent. */
export function saveAttendance(
  token: string,
  sheet: { classId: string; date: string; entries: AttendanceEntry[] },
): Promise<{ studentId: string; status: AttendanceStatus; notes: string | null }[]> {
  return apiPost(`${BASE}/bulk`, token, sheet);
}

/** What was recorded for the children of the connected parent, most recent first. */
export function getMyChildrenAttendance(
  token: string,
  page: number,
): Promise<{ items: MyChildAttendance[]; total: number }> {
  return apiGet(`${BASE}/my-children?page=${page}&pageSize=${HISTORY_PAGE_SIZE}`, token);
}
