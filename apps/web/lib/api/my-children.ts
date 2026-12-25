import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';

import { apiGet } from './http';

export interface ChildAttendance {
  studentId: string;
  studentName: string;
  /** A calendar day: `2026-12-07`. */
  date: string;
  status: AttendanceStatus;
  notes: string | null;
}

/** The latest attendance of every child of the parent who asks, the most recent first. */
export async function getMyChildrenAttendance(token: string): Promise<ChildAttendance[]> {
  const { items } = await apiGet<{ items: ChildAttendance[] }>(
    '/api/attendance/my-children',
    token,
  );
  return items;
}
