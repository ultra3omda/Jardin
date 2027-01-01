import type { DashboardOverview } from '@/lib/api/dashboard';

/** What the API answers for the first screen on a day when nothing was recorded yet. */
const NOTHING_YET: DashboardOverview = {
  today: '2026-12-23',
  totalStudents: 0,
  classesCount: 0,
  attendanceTaken: false,
  classesMarked: 0,
  presentToday: null,
  attendanceRate: null,
  todayAttendance: { present: null, absent: null, late: null, excused: null },
  absentStudents: [],
  averageGrade: null,
  averageTerm: null,
  newGrades: null,
  recentGrades: [],
  pendingPayments: null,
  amountDue: null,
  overduePayments: null,
  overdueAmount: null,
  journalToday: null,
  photosToday: null,
  activitiesToday: null,
  evalsToGrade: null,
  todayLessons: null,
  canteenToday: null,
  busesActive: null,
  infirmaryToday: null,
  contractsDue: null,
  announcements: [],
};

export function overviewOf(known: Partial<DashboardOverview>): DashboardOverview {
  return { ...NOTHING_YET, ...known };
}

/** A morning at school, once the register of two classes out of three is called. */
export const REGISTER_CALLED: Partial<DashboardOverview> = {
  totalStudents: 60,
  classesCount: 3,
  attendanceTaken: true,
  classesMarked: 2,
  presentToday: 37,
  attendanceRate: 93,
  todayAttendance: { present: 36, absent: 2, late: 1, excused: 1 },
  absentStudents: [
    { name: 'Lina Ben Ali', className: 'CP-A', status: 'ABSENT' },
    { name: 'Yassine Trabelsi', className: 'CP-A', status: 'ABSENT' },
    { name: 'Sami Gharbi', className: null, status: 'LATE' },
    { name: 'Nour Jaziri', className: 'CE1-B', status: 'EXCUSED' },
  ],
};
