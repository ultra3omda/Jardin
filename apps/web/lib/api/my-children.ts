import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';

import { apiGet } from './http';

/** The marks of a child in the period in progress. */
export interface ChildGrades {
  childName: string;
  className: string;
  subjects: { subjectName: string; subjectEmoji?: string; grade: number | null; outOf: number }[];
  average: number | null;
}

export interface ChildAttendance {
  studentId: string;
  studentName: string;
  /** A calendar day: `2026-12-07`. */
  date: string;
  status: AttendanceStatus;
  notes: string | null;
}

/** The marks of every child of the parent who asks. */
export function getMyChildrenGrades(token: string): Promise<ChildGrades[]> {
  return apiGet('/api/evaluations/my-grades', token);
}

/** The latest attendance of every child of the parent who asks, the most recent first. */
export async function getMyChildrenAttendance(token: string): Promise<ChildAttendance[]> {
  const { items } = await apiGet<{ items: ChildAttendance[] }>(
    '/api/attendance/my-children',
    token,
  );
  return items;
}
