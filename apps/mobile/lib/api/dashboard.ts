import { useQuery } from '@tanstack/react-query';
import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

/** Each is `null` as long as nobody was marked: zero would mean that nobody came. */
export interface DashboardRegister {
  present: number | null;
  absent: number | null;
  late: number | null;
  excused: number | null;
}

export interface DashboardAbsentStudent {
  name: string;
  className: string | null;
  status: 'ABSENT' | 'LATE' | 'EXCUSED';
}

export interface DashboardAnnouncement {
  title: string;
  /** Already written for people: `23/12/2026`. */
  date: string;
}

export interface DashboardRecentGrade extends Omit<DashboardAnnouncement, 'title'> {
  studentName: string;
  subject: string;
  score: number;
  maxScore: number;
}

/**
 * The first screen of someone, about the people they are in charge of. A figure is `null` when it
 * is not known yet, or when it is not for that role.
 * Mirrors apps/api/src/dashboard/dashboard.service.ts.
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

/** For the people of a school; those of the platform have no such figures. */
export function useDashboardOverview() {
  return useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: () => fetchApi<DashboardOverview>('/api/dashboard/overview'),
    staleTime: LIVE_DATA_STALE_MS,
  });
}
