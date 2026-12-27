import type { AttendanceStatus } from '@/lib/api/attendance';
import type { DashboardOverview, DashboardRegister } from '@/lib/api/dashboard';

/** What the first screen knows of the presence of the children of a parent. */
export type ChildPresence =
  /** Nobody was marked yet: never read as an absence. */
  | { known: 'notCalled' }
  /** Every child of the family was marked the same way. */
  | { known: 'status'; status: AttendanceStatus }
  /** They were not marked alike, and the figures do not say who: how many came. */
  | { known: 'count'; present: number; total: number };

const REGISTER: [keyof DashboardRegister, AttendanceStatus][] = [
  ['present', 'PRESENT'],
  ['late', 'LATE'],
  ['absent', 'ABSENT'],
  ['excused', 'EXCUSED'],
];

/**
 * The figures of a parent count their own children only. One child, or children all marked
 * alike, are told in a word; else the count is all there is to say.
 */
export function childPresenceOf({
  presentToday,
  todayAttendance,
  totalStudents,
}: Pick<DashboardOverview, 'presentToday' | 'todayAttendance' | 'totalStudents'>): ChildPresence {
  if (presentToday === null) return { known: 'notCalled' };
  const marked = REGISTER.filter(([column]) => todayAttendance[column]);
  const [only] = marked;
  if (!only) return { known: 'notCalled' };
  const isForAll = totalStudents <= 1 || (todayAttendance[only[0]] ?? 0) >= totalStudents;
  if (marked.length === 1 && isForAll) return { known: 'status', status: only[1] };
  return { known: 'count', present: presentToday, total: totalStudents };
}
