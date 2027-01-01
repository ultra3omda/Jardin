import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';

import { apiGet } from './http';
import type { ListSecurityIncidentsResponse } from './security';

export interface DashboardRecentGrade {
  studentName: string;
  subject: string;
  score: number;
  maxScore: number;
  /** Already written for people: `23/12/2026`. */
  date: string;
}

export interface DashboardAnnouncement {
  title: string;
  date: string;
}

export interface DashboardAbsentStudent {
  name: string;
  className: string | null;
  status: Exclude<AttendanceStatus, 'PRESENT'>;
}

/** Each is `null` as long as nobody was marked: zero would mean that nobody came. */
export interface DashboardRegister {
  present: number | null;
  absent: number | null;
  late: number | null;
  excused: number | null;
}

/**
 * The first screen of someone, about the people they are in charge of. A figure is `null` when it
 * is not known yet, or when it is not for that role.
 */
export interface DashboardOverview {
  /** The day it is at the school, `YYYY-MM-DD`: every figure "of today" is about it. */
  today: string | null;
  totalStudents: number;
  classesCount: number;
  attendanceTaken: boolean;
  classesMarked: number;
  presentToday: number | null;
  attendanceRate: number | null;
  todayAttendance: DashboardRegister;
  /** The first ones, not all of them. */
  absentStudents: DashboardAbsentStudent[];
  averageGrade: number | null;
  /** The term of the average. */
  averageTerm: string | null;
  newGrades: number | null;
  recentGrades: DashboardRecentGrade[];
  /** Invoices with something left to pay, and what is left on them, in TND. */
  pendingPayments: number | null;
  amountDue: number | null;
  /** Those of them that are past their due day. */
  overduePayments: number | null;
  overdueAmount: number | null;
  journalToday: number | null;
  photosToday: number | null;
  activitiesToday: number | null;
  evalsToGrade: number | null;
  todayLessons: number | null;
  canteenToday: number | null;
  busesActive: number | null;
  infirmaryToday: number | null;
  /** Contracts whose trial period or term ends within thirty days, for the direction. */
  contractsDue: number | null;
  announcements: DashboardAnnouncement[];
}

export function getDashboardOverview(token: string): Promise<DashboardOverview> {
  return apiGet<DashboardOverview>('/api/dashboard/overview', token);
}

/** The latest incidents nobody closed yet, and how many there are. */
export function listOpenIncidents(
  token: string,
  count: number,
): Promise<ListSecurityIncidentsResponse> {
  const query = new URLSearchParams({ status: 'OPEN', page: '1', pageSize: String(count) });
  return apiGet(`/api/security-incidents?${query}`, token);
}
