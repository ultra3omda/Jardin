import { pupil } from '@/lib/api/__tests__/fake-school-api';
import { inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { SecurityIncident, SecurityIncidentType } from '@/lib/api/security';
import type { TenantType } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { anOverview, FULL_DAY } from '@/lib/dashboard/__tests__/an-overview';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { INCIDENT_TYPES } from '@/lib/validation/security.schemas';

import DashboardPage from '../page';

/** A day with something in every panel. */
const BUSY_DAY: DashboardOverview = {
  ...FULL_DAY,
  todayAttendance: { present: 40, absent: 3, late: 1, excused: 1 },
  absentStudents: [
    { name: 'لينا الحداد', className: 'السنة الأولى', status: 'ABSENT' },
    { name: 'يوسف الغربي', className: null, status: 'LATE' },
    { name: 'آدم الطرابلسي', className: 'السنة الأولى', status: 'EXCUSED' },
  ],
  averageTerm: 'الثلاثي الأول',
  recentGrades: [
    { studentName: 'لينا الحداد', subject: 'الحساب', score: 15, maxScore: 20, date: '23/12/2026' },
  ],
  announcements: [{ title: 'اجتماع الأولياء', date: '23/12/2026' }],
};

const incidentOf = (type: SecurityIncidentType, location: string | null): SecurityIncident => ({
  id: type,
  type,
  severity: 'HIGH',
  location,
  occurredAt: '2026-12-22T10:00:00Z',
  description: 'دخان في المطبخ',
  status: 'OPEN',
  resolutionNote: null,
  resolvedAt: null,
  reportedById: 'u1',
  resolvedById: null,
  createdAt: '',
  updatedAt: '',
});

const PUPILS = [null, 'المجموعة الأولى', 'المجموعة الأولى'].map((className, i) => ({
  ...pupil(`s${i}`, 'لينا', 'الحداد', 'c1'),
  className,
}));
const entryOf = (studentId: string) => ({
  id: `j-${studentId}`,
  studentId,
  studentName: 'لينا الحداد',
  date: '2026-12-23',
  meals: 'النصف',
  nap: '1 h 30',
  mood: 'HAPPY',
  bathroom: null,
  activitiesNote: null,
  generalNote: 'يوم جميل.',
  photoUrl: null,
  authorId: 'u1',
  createdAt: '',
  updatedAt: '',
});

const SCHOOL = {
  '/api/dashboard/overview': () => BUSY_DAY,
  '/api/security-incidents': () => ({
    items: INCIDENT_TYPES.map((type, i) => incidentOf(type, i ? 'المطبخ' : null)),
    total: 9,
  }),
  '/api/classes': () => ({ items: [{ id: 'c1', name: 'المجموعة الأولى' }], total: 1 }),
  '/api/students/directory': () => ({ items: PUPILS, total: PUPILS.length }),
  '/api/journal': () => ({ items: [entryOf('s1')], total: 1 }),
  '/api/students/my-children': () => PUPILS,
};
/** Where nothing was recorded today: every figure says why it is not there. */
const NOTHING = { '/api/dashboard/overview': () => anOverview() };

/** The first screen of somebody with an Arabic name, in a nursery when `type` says so. */
const firstScreen = (type?: TenantType) =>
  function open() {
    if (type) inSchoolOf(type);
    const { user, tenant } = useAuthStore.getState();
    if (user) useAuthStore.setState({ user: { ...user, firstName: 'سلمى' } });
    // The direction reads the name of its school under the title: it is Arabic like the rest.
    if (tenant) useAuthStore.setState({ tenant: { ...tenant, name: 'روضة النور' } });
    return <DashboardPage />;
  };

const inSchool = { page: firstScreen(), routes: SCHOOL, nothing: NOTHING };
const inNursery = { ...inSchool, page: firstScreen('KINDERGARTEN'), inKindergarten: false };

readsInArabic('The first screen of the direction', { ...inSchool, role: 'SCHOOL_ADMIN' });
readsInArabic('The same in a nursery', { ...inNursery, role: 'SCHOOL_ADMIN' });
readsInArabic('The first screen of the staff', { ...inSchool, role: 'STAFF' });
readsInArabic('The first screen of a teacher', { ...inSchool, role: 'TEACHER' });
readsInArabic('The first screen of an educator', { ...inNursery, role: 'TEACHER' });
readsInArabic('The first screen of a parent', { ...inSchool, role: 'PARENT' });
readsInArabic('The first screen of a parent of a nursery', { ...inNursery, role: 'PARENT' });
