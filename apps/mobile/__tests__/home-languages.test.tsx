/** The first screen of each role, in another language than French. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import DashboardScreen from '@/app/(app)/dashboard';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { AuthUser, TenantType } from '@/lib/auth/types';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { TEACHER } from '@/lib/test-utils/sessions';
import { overviewOf } from './support/dashboard-answer';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  openFor,
  outOfReach,
  type Routes,
} from './support/in-language';

const named = (user: AuthUser): AuthUser => ({
  ...user,
  firstName: 'أمل',
  lastName: 'الطرابلسي',
});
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

/** The first morning of the year: nothing is written yet. */
const FIRST_MORNING = overviewOf({ today: '2026-09-02', overduePayments: 0, evalsToGrade: 0 });

const answering = (overview: DashboardOverview): Routes => ({
  'GET /api/dashboard/overview': () => json(200, overview),
});

const openIn = (language: string, user: AuthUser, type: TenantType, routes: Routes) =>
  openFor({ language, user, school: { type } }, <DashboardScreen />, routes);

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

/** The cards as they are heard; a number and its unit are read with a plain space. */
const heard = (screen: Screen) =>
  screen
    .allByRole('button')
    .map(({ props }) => String(props.accessibilityLabel).replace(/\s/g, ' '));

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
    ['مرحبًا، أمل', 'تلاميذي', 'تنقصها أعداد', 'حصص اليوم', 'أدواتي'],
    ['أُدخلت كل الأعداد', 'لا توجد أقسام في 2026-2027'],
  ],
  [
    'an educator',
    IN_CLASS,
    'KINDERGARTEN',
    ['أطفال مجموعاتي', 'مجموعتان', 'اليوميات المعبّأة', 'بلا مجموعة'],
    ['لم تُجرَ المناداة', 'الرقم غير متاح'],
  ],
])('the first screen of %s, in Arabic', (_who, user, type, day, morning) => {
  it('tells the day', async () => {
    const screen = await openIn('ar', user, type, answering(FULL_DAY));

    expectArabic(screen, ...day, 'زيارة المتحف', 'عرض كل الإعلانات');
  });

  it('says what is not known yet', async () => {
    const screen = await openIn('ar', user, type, answering(FIRST_MORNING));

    expectArabic(screen, ...morning);
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', user, type, outOfReach(answering(FULL_DAY)));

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
    ['Hola, أمل', 'Asistencia del día', 'Sin clase', 'Y 4 alumnos más.'],
    [
      'Mis alumnos: 14, 2 clases',
      'Evaluaciones por corregir: 2, Faltan notas',
      'Sesiones de hoy: 4',
      'Mis herramientas',
    ],
  ],
  [
    'en',
    'an educator',
    IN_CLASS,
    'KINDERGARTEN',
    ['Hello, أمل', "Today's attendance", 'No group', 'And 4 other children.'],
    [
      'Children in my groups: 14, 2 groups',
      'Children present: 11, out of 14 children',
      'Journals filled in: 11, out of 14 children',
      'My tools',
    ],
  ],
])('is read in %s by %s', async (language, _who, user, type, shown, cards) => {
  const screen = await openIn(language, user, type, answering(FULL_DAY));

  expect(screen.texts()).toEqual(expect.arrayContaining(shown));
  expect(heard(screen)).toEqual(expect.arrayContaining(cards));
});
