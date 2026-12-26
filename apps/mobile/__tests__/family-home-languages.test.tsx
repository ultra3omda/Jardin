/** The first screen of a parent, in another language than French. */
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
import type { TenantType } from '@/lib/auth/types';
import { json } from '@/lib/test-utils/fake-api';
import { PARENT } from '@/lib/test-utils/sessions';
import { overviewOf } from './support/dashboard-answer';
import { answering, expectArabic, heard, named, openIn, read } from './support/home-in-language';
import {
  RETRY_IN_ARABIC,
  backToFrench,
  listOf,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

const LINA = {
  id: 's1',
  firstName: 'لينا',
  lastName: 'الحداد',
  classId: 'c1',
  className: 'القسم أ',
  classLevel: null,
  photoUrl: null,
};
/** Not in a class yet. */
const SAMI = { ...LINA, id: 's2', firstName: 'سامي', classId: null, className: null };

const ENTRY = {
  id: 'j1',
  studentId: 's1',
  studentName: 'لينا الحداد',
  date: '2026-12-23',
  meals: 'Tout mangé',
  nap: null,
  mood: 'HAPPY',
  bathroom: null,
  activitiesNote: null,
  generalNote: 'يوم جميل.',
  photoUrl: null,
  authorId: 'educator',
  createdAt: '',
  updatedAt: '',
};

const FULL_DAY = overviewOf({
  totalStudents: 2,
  attendanceTaken: true,
  presentToday: 1,
  todayAttendance: { present: 1, absent: 1, late: 0, excused: 0 },
  activitiesToday: 2,
  pendingPayments: 3,
  amountDue: 350.5,
  overduePayments: 1,
  announcements: [{ title: 'زيارة المتحف', date: '21/12/2026' }],
});

const familyOf = (overview: DashboardOverview): Routes => ({
  ...answering(overview),
  'GET /api/students/my-children': () => json(200, [LINA, SAMI]),
  'GET /api/evaluations/my-grades': () => json(200, [{ studentId: 's1', average: 13.456 }]),
  // Asked for all of them, or for one: only Lina has something written.
  'GET /api/journal': ({ query }) => (query.studentId === 's2' ? listOf() : listOf(ENTRY)),
});

const openHome = (language: string, type: TenantType, routes: Routes) =>
  openIn(language, named(PARENT), type, <DashboardScreen />, routes);

afterEach(backToFrench);

describe('the first screen of the parent of a pupil, in Arabic', () => {
  it('tells what is to be paid and how the children do', async () => {
    const screen = await openHome('ar', 'PRIMARY_SCHOOL', familyOf(FULL_DAY));

    expectArabic(
      screen,
      'مرحبًا، أمل',
      '3 فواتير في انتظار الدفع',
      'فاتورة واحدة متأخرة',
      'المعدل: 13,46/20',
      'يوم جميل.',
      'زيارة المتحف',
    );

    // One child at a time: the other is a press away, on the same screen.
    await screen.press('سامي', 'tab');
    expectArabic(screen, 'سامي الحداد', 'بلا قسم');
  });

  it('is a button to each screen, not a link that a keyboard cannot open', async () => {
    const screen = await openHome('ar', 'PRIMARY_SCHOOL', familyOf(FULL_DAY));

    for (const name of ['عرض الفواتير', 'عرض اليوميات', 'عرض كل الإعلانات']) {
      expect(screen.allByRole('button', name)).toHaveLength(1);
    }
    expect(screen.allByRole('link')).toEqual([]);
  });

  it('says that nobody is linked to the account', async () => {
    const screen = await openHome('ar', 'PRIMARY_SCHOOL', withNothing(familyOf(overviewOf({}))));

    expectArabic(screen, 'لا يوجد أي طفل مرتبط بحسابك');
  });

  it('says that only the averages did not load', async () => {
    const screen = await openHome('ar', 'PRIMARY_SCHOOL', {
      ...familyOf(FULL_DAY),
      'GET /api/evaluations/my-grades': () => json(400, {}),
      'GET /api/journal': () => json(400, {}),
    });

    expectArabic(screen, 'لينا الحداد', 'تعذّر تحميل المعدلات.', 'تعذّر تحميل اليوميات.');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openHome('ar', 'PRIMARY_SCHOOL', outOfReach(familyOf(FULL_DAY)));

    expectArabic(screen, 'تعذّر تحميل لوحة القيادة.', 'الواجبات', 'الأعداد');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

describe('the first screen of the parent of a nursery, in Arabic', () => {
  it('tells the day of each child', async () => {
    const screen = await openHome('ar', 'KINDERGARTEN', familyOf(FULL_DAY));

    expectArabic(screen, '1 من 2 أطفال حاضرون', 'أكل كل شيء', 'سعيد', 'يوم جميل.');

    await screen.press('سامي', 'tab');
    expectArabic(
      screen,
      'سامي الحداد',
      'لم تُكتب يوميات اليوم بعد.',
      'يعبّئها الفريق في نهاية اليوم.',
    );
  });

  it('says what is not known yet', async () => {
    const routes = familyOf(overviewOf({ totalStudents: 2 }));
    const screen = await openHome('ar', 'KINDERGARTEN', routes);

    expectArabic(screen, 'لم تُجرَ المناداة');
  });

  it('says that a journal did not load', async () => {
    const screen = await openHome('ar', 'KINDERGARTEN', {
      ...familyOf(FULL_DAY),
      'GET /api/journal': () => json(400, {}),
    });

    expectArabic(screen, 'لينا الحداد', 'تعذّر تحميل اليوميات.');
  });

  it.each([
    ['PRESENT', 'present', 'حاضر'],
    ['LATE', 'late', 'متأخر'],
    ['ABSENT', 'absent', 'غائب'],
    ['EXCUSED', 'excused', 'بعذر'],
  ])('says in a word that an only child is %s', async (_status, column, word) => {
    const nobody = { present: 0, absent: 0, late: 0, excused: 0 };
    const day = { ...FULL_DAY, totalStudents: 1, todayAttendance: { ...nobody, [column]: 1 } };
    const screen = await openHome('ar', 'KINDERGARTEN', familyOf(day));

    expectArabic(screen, word);
  });
});

it.each<[string, TenantType, shown: string[], cards: string[]]>([
  [
    'en',
    'PRIMARY_SCHOOL',
    ['To do', 'TND 350.500', '3 invoices to pay', '1 overdue invoice', 'Average: 13.46/20'],
    ['Marks', 'Homework', 'Timetable', 'Attendance', 'My invoices', 'Calendar'],
  ],
  [
    'es',
    'KINDERGARTEN',
    [
      '1 de 2 niños presentes',
      'Se lo ha comido todo',
      'Actividades del día: 2',
      'Por hacer',
      '3 facturas por pagar',
      '1 factura vencida',
    ],
    ['Diario', 'Comedor', 'Asistencia', 'Citas'],
  ],
])('is read in %s by the parent of a %s', async (language, type, shown, cards) => {
  const screen = await openHome(language, type, familyOf(FULL_DAY));

  expect(read(screen)).toEqual(expect.arrayContaining(shown));
  expect(heard(screen)).toEqual(expect.arrayContaining(cards));
});
