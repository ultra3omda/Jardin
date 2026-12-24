/** The classes, the roll call and the timetable in another language than French. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import AttendanceScreen from '@/app/(app)/classes/attendance/[id]';
import ClassesScreen from '@/app/(app)/classes/index';
import TeacherScheduleScreen from '@/app/(app)/classes/schedule';
import ManageClassesScreen from '@/app/(app)/manage/classes';
import type { AuthUser } from '@/lib/auth/types';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { useFakeClock } from '@/lib/test-utils/render';
import { PARENT, TEACHER } from '@/lib/test-utils/sessions';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  listOf,
  openFor,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

/** Half past ten on Thursday 15 October, at school. */
const NOW = Date.parse('2026-10-15T09:30:00.000Z');

const schoolClass = (id: string, name: string, schoolYear: string, studentCount: number) => ({
  id,
  name,
  level: 'السنة الأولى',
  schoolYear,
  studentCount,
  subject: 'حساب',
});
const CLASS = schoolClass('c1', 'القسم أ', '2026-2027', 24);

const AMAL = { id: 't1', firstName: 'أمل', lastName: 'الطرابلسي', isActive: false };

const lesson = (id: string, dayOfWeek: number, rest: object = {}) => ({
  id,
  classId: 'c1',
  className: CLASS.name,
  dayOfWeek,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'حساب',
  room: '4',
  teacher: AMAL,
  ...rest,
});

const line = (studentId: string, status: string | null, rest: object = {}) => ({
  studentId,
  firstName: 'لينا',
  lastName: `الطرابلسي ${studentId}`,
  status,
  notes: null,
  recordedIn: null,
  ...rest,
});

const refusal = () => json(409, { code: 'REFUSED', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/classes': () => listOf(CLASS, schoolClass('c2', 'القسم ب', '2025-2026', 1)),
  'GET /api/classes/c1': () =>
    json(200, { ...CLASS, teachers: [], timeSlots: [lesson('l1', 1), lesson('l2', 7)] }),
  'GET /api/classes/my-schedule': () => listOf(lesson('l1', 1), lesson('l2', 6)),
  'GET /api/users/teachers': () =>
    listOf({ ...AMAL, email: '', role: 'TEACHER', createdAt: '', deletedAt: null }),
  'GET /api/subjects': () => listOf({ id: 's1', name: 'حساب', emoji: null, coefficient: 1 }),
  'GET /api/evaluations/my-grades': () =>
    json(200, [
      {
        studentId: 'lina',
        childName: 'لينا الطرابلسي',
        className: CLASS.name,
        period: { id: 't1', name: 'الثلاثي الأول', schoolYear: '2026-2027' },
        average: 14.25,
        subjects: [],
      },
    ]),
  'GET /api/attendance/sheet': () =>
    json(200, {
      classId: 'c1',
      className: CLASS.name,
      date: '2026-10-15',
      lastSaved: { at: '2026-10-15T07:12:00.000Z', by: 'أمل الطرابلسي' },
      lines: [
        line('1', 'PRESENT'),
        line('2', 'ABSENT', { notes: 'شهادة طبية' }),
        line('3', 'LATE'),
        line('4', 'EXCUSED', {
          recordedIn: { classId: 'c2', name: 'القسم ب', schoolYear: '2026-2027' },
        }),
        line('5', null),
      ],
    }),
};

const open = (user: AuthUser, page: ReactElement, routes: Routes = ROUTES, language = 'ar') =>
  openFor({ language, user }, page, routes);

beforeEach(() => {
  useFakeClock(NOW);
  visit('/classes/attendance/c1', { id: 'c1' });
});
afterEach(backToFrench);

const SCREENS: [name: string, user: AuthUser, page: ReactElement][] = [
  ['the classes of a teacher', TEACHER, <ClassesScreen key="teacher" />],
  ['the classes of a school', DIRECTION, <ClassesScreen key="school" />],
  ['the classes of a parent', PARENT, <ClassesScreen key="parent" />],
  ['the classes to manage', DIRECTION, <ManageClassesScreen key="manage" />],
  ['the timetable of a teacher', TEACHER, <TeacherScheduleScreen key="timetable" />],
  ['a roll call', TEACHER, <AttendanceScreen key="roll-call" />],
];

describe('in Arabic, no French word is left', () => {
  it.each(SCREENS)('on %s', async (_, user, page) => {
    const screen = await open(user, page);

    expect(screen.texts().length).toBeGreaterThan(3);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when there is nothing in %s', async (_, user, page) => {
    const routes = {
      ...withNothing(ROUTES),
      'GET /api/attendance/sheet': () =>
        json(200, { classId: 'c1', className: CLASS.name, lastSaved: null, lines: [] }),
    };
    const screen = await open(user, page, routes);

    expect(screen.texts().length).toBeGreaterThan(0);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when %s could not be loaded', async (_, user, page) => {
    const screen = await open(user, page, outOfReach(ROUTES));

    expect(screen.allByRole('button', RETRY_IN_ARABIC).length).toBeGreaterThan(0);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('while a roll call is taken, refused and left', async () => {
    const screen = await open(TEACHER, <AttendanceScreen />, {
      ...ROUTES,
      'POST /api/attendance/bulk': refusal,
    });
    await screen.press('الطرابلسي 1 لينا: غائب', 'radio');
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.press('حفظ المناداة');
    expect(screen.shows('لم تُحفظ المناداة. سبب الرفض.')).toBe(true);
    await screen.press('اليوم السابق');
    expect(screen.shows('تغيير واحد غير محفوظ، سيضيع.')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('in the form of a new class', async () => {
    const screen = await open(DIRECTION, <ManageClassesScreen />, {
      ...ROUTES,
      'POST /api/classes': refusal,
    });
    await screen.press('قسم جديد');
    await screen.press('إنشاء');
    expect(screen.shows('أدخل المستوى')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.type('الاسم', 'القسم ج');
    await screen.type('المستوى', 'السنة الثانية');
    await screen.press('إنشاء');
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('when a teacher is given a class', async () => {
    const screen = await open(DIRECTION, <ManageClassesScreen />);
    await screen.press('إسناد معلّم إلى القسم أ');
    await screen.press('إسناد');

    expect(screen.shows('اختر المعلّم')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('in the timetable of a class', async () => {
    const screen = await open(DIRECTION, <ManageClassesScreen />, {
      ...ROUTES,
      'POST /api/classes/c1/timeslots': () =>
        json(409, {
          code: 'ROOM_ALREADY_USED',
          message: 'CP-B occupe déjà Salle 1 le lundi de 08:00 à 09:00.',
          conflict: {
            className: 'القسم ب',
            dayOfWeek: 1,
            periodStart: '08:00',
            periodEnd: '09:00',
            room: 'القاعة 1',
          },
        }),
    });
    await screen.press('جدول أوقات القسم أ');
    await screen.type('البداية', '10:00');
    await screen.type('النهاية', '09:00');
    await screen.press('إضافة الحصة');
    expect(screen.shows('يجب أن تكون بعد البداية')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.type('النهاية', '11:00');
    await screen.press('المادة. اختر…');
    await screen.press('حساب', 'radio');
    await screen.press('إضافة الحصة');
    expect(screen.shows('توجد حصة مع القسم ب في القاعة 1 يوم الاثنين من 08:00 إلى 09:00.')).toBe(
      true,
    );
    expect(screen.allByRole('button', 'مشاركة القاعة')).toHaveLength(1);
    expect(latinWordsOn(screen)).toEqual([]);
  });
});

describe('the words chosen', () => {
  it('are those of an English teacher', async () => {
    const screen = await open(TEACHER, <AttendanceScreen />, ROUTES, 'en');

    expect(screen.texts()).toEqual(
      expect.arrayContaining(['Absent', 'Late', '5 students · 2 present']),
    );
    expect(screen.shows('Students not marked yet: 1. Last saved: 15/10/2026, 08:12, by')).toBe(
      true,
    );
  });

  it('are those of a Spanish school', async () => {
    const screen = await open(DIRECTION, <ManageClassesScreen />, ROUTES, 'es');
    expect(screen.shows('السنة الأولى · 24 alumnos')).toBe(true);

    await screen.press('Eliminar القسم أ');
    expect(screen.shows('¿Eliminar القسم أ?')).toBe(true);
  });
});
