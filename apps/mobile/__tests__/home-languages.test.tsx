/** The first screen of those who work in a school, in another language than French. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import DashboardScreen from '@/app/(app)/dashboard';
import type { AuthUser, TenantType } from '@/lib/auth/types';
import { TEACHER } from '@/lib/test-utils/sessions';
import { overviewOf } from './support/dashboard-answer';
import { answering, expectArabic, heard, named, openIn, read } from './support/home-in-language';
import { json } from '@/lib/test-utils/fake-api';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  outOfReach,
  type Routes,
} from './support/in-language';

const HEAD = named(DIRECTION);
const STAFF: AuthUser = { ...HEAD, id: 'user-staff', role: 'STAFF' };
const IN_CLASS = named(TEACHER);

/** A day on which every figure has something to say, in a school that writes in Arabic. */
const FULL_DAY = overviewOf({
  totalStudents: 14,
  classesCount: 2,
  attendanceTaken: true,
  classesMarked: 1,
  presentToday: 11,
  attendanceRate: 92,
  todayAttendance: { present: 10, absent: 5, late: 1, excused: 1 },
  absentStudents: [
    { name: 'لينا الحداد', className: 'القسم أ', status: 'ABSENT' },
    { name: 'سامي الغربي', className: null, status: 'LATE' },
    { name: 'نور الجزيري', className: 'القسم أ', status: 'EXCUSED' },
  ],
  averageGrade: 13.456,
  averageTerm: 'الثلاثي الأول',
  overduePayments: 3,
  overdueAmount: 450.5,
  journalToday: 11,
  activitiesToday: 2,
  evalsToGrade: 2,
  todayLessons: 4,
  canteenToday: 41,
  busesActive: 2,
  infirmaryToday: 1,
  announcements: [{ title: 'زيارة المتحف', date: '21/12/2026' }],
});

/** A teacher reads their classes, and where each stands: one class, whose register is not called. */
const CLASS = { id: 'c1', name: 'القسم أ', level: '1', schoolYear: '2026-2027', studentCount: 14 };
const PUPIL = {
  studentId: 's1',
  firstName: 'لينا',
  lastName: 'الحداد',
  status: null,
  notes: null,
  recordedIn: null,
};
const teaching: Routes = {
  'GET /api/classes': () => json(200, { items: [CLASS], total: 1 }),
  'GET /api/attendance/sheet': ({ query }) =>
    json(200, { ...query, className: CLASS.name, lastSaved: null, lines: [PUPIL] }),
  'GET /api/journal': () => json(200, { items: [], total: 0, page: 1, pageSize: 1 }),
};
const atSchool = (overview: Parameters<typeof answering>[0]): Routes => ({
  ...answering(overview),
  ...teaching,
});

/** The first morning of the year: nothing is written yet. */
const FIRST_MORNING = overviewOf({ today: '2026-09-02', overduePayments: 0, evalsToGrade: 0 });

afterEach(backToFrench);

describe.each<[who: string, AuthUser, TenantType, day: string[], morning: string[]]>([
  [
    'the direction of a school',
    HEAD,
    'PRIMARY_SCHOOL',
    ['مرحبًا، أمل', 'قسمان', 'أُجريت المناداة في قسم واحد', 'بلا قسم', 'و4 تلاميذ آخرين.'],
    ['لا توجد أقسام في 2026-2027', 'لا توجد فواتير متأخرة', 'لم تُجرَ المناداة بعد اليوم.'],
  ],
  [
    'the direction of a nursery',
    HEAD,
    'KINDERGARTEN',
    ['مجموعتان', 'من أصل 14 طفلًا', 'بلا مجموعة', 'و4 أطفال آخرين.'],
    ['لا توجد مجموعات في 2026-2027', 'الرقم غير متاح'],
  ],
  [
    'the staff',
    STAFF,
    'PRIMARY_SCHOOL',
    ['الوجبات المحجوزة', 'خطوط الحافلات', 'زيارات غرفة التمريض', 'أدواتي'],
    ['الرقم غير متاح'],
  ],
  [
    'a teacher',
    IN_CLASS,
    'PRIMARY_SCHOOL',
    [
      'مرحبًا، أمل',
      'أقسامي اليوم',
      'القسم أ',
      'المناداة لم تُجرَ بعد',
      'تنقصها أعداد',
      'حصص اليوم',
    ],
    ['أقسامي اليوم', 'المناداة لم تُجرَ بعد'],
  ],
  [
    'an educator',
    IN_CLASS,
    'KINDERGARTEN',
    ['مجموعاتي اليوم', 'القسم أ', 'المناداة لم تُجرَ بعد'],
    ['مجموعاتي اليوم', 'المناداة لم تُجرَ بعد'],
  ],
])('the first screen of %s, in Arabic', (_who, user, type, day, morning) => {
  it('tells the day', async () => {
    const screen = await openIn('ar', user, type, <DashboardScreen />, atSchool(FULL_DAY));

    expectArabic(screen, ...day, 'زيارة المتحف', 'عرض كل الإعلانات');
  });

  it('says what is not known yet', async () => {
    const screen = await openIn('ar', user, type, <DashboardScreen />, atSchool(FIRST_MORNING));

    expectArabic(screen, ...morning);
  });

  it('says that it did not load, and offers to try again', async () => {
    const nothing = outOfReach(atSchool(FULL_DAY));
    const screen = await openIn('ar', user, type, <DashboardScreen />, nothing);

    expectArabic(screen, 'تعذّر تحميل لوحة القيادة.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

it.each<[string, who: string, AuthUser, TenantType, shown: string[], cards: string[]]>([
  [
    'en',
    'the direction of a school',
    HEAD,
    'PRIMARY_SCHOOL',
    ['Hello, أمل', 'No class', 'Excused', 'And 4 other students.', 'View all announcements'],
    [
      'Students: 14, 2 classes',
      'Attendance today: 92%, Roll call taken in 1 class out of 2',
      'Overdue invoices: 3, TND 450.500 to collect',
      'Overall average: 13.46, الثلاثي الأول',
    ],
  ],
  [
    'es',
    'the direction of a nursery',
    HEAD,
    'KINDERGARTEN',
    ['Hola, أمل', 'Sin grupo', 'Justificado', 'Y 4 niños más.', 'Ver todos los avisos'],
    [
      'Niños: 14, 2 grupos',
      'Niños presentes: 11, de 14 niños',
      'Diarios rellenados: 11, de 14 niños',
      'Actividades del día: 2',
    ],
  ],
  [
    'en',
    'the staff',
    STAFF,
    'PRIMARY_SCHOOL',
    ['Infirmary visits', 'today'],
    ['Meals booked: 41, for today', 'Bus lines: 2, in service', 'My tools'],
  ],
  [
    'es',
    'a teacher',
    IN_CLASS,
    'PRIMARY_SCHOOL',
    ['Hola, أمل', 'Mis clases de hoy', 'Lista por pasar', 'Por hacer'],
    ['Evaluaciones por corregir: 2, Faltan notas, Introducir las notas', 'Sesiones de hoy: 4, Ver'],
  ],
  [
    'en',
    'an educator',
    IN_CLASS,
    'KINDERGARTEN',
    ['Hello, أمل', 'My groups today', 'Roll call to take'],
    [],
  ],
])('is read in %s by %s', async (language, _who, user, type, shown, cards) => {
  const screen = await openIn(language, user, type, <DashboardScreen />, atSchool(FULL_DAY));

  expect(read(screen)).toEqual(expect.arrayContaining(shown));
  expect(heard(screen)).toEqual(expect.arrayContaining(cards));
});
