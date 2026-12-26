/** Assessments, marks and homework in another language than French. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import GradeEntryScreen from '@/app/(app)/pedagogy/evaluations/[id]';
import EvaluationsListScreen from '@/app/(app)/pedagogy/evaluations/index';
import NewEvaluationScreen from '@/app/(app)/pedagogy/evaluations/new';
import HomeworkDetailScreen from '@/app/(app)/pedagogy/homework/[id]';
import HomeworkListScreen from '@/app/(app)/pedagogy/homework/index';
import NewHomeworkScreen from '@/app/(app)/pedagogy/homework/new';
import PedagogyScreen from '@/app/(app)/pedagogy/index';
import type { AuthUser } from '@/lib/auth/types';
import { useMarkDrafts } from '@/lib/grades/mark-drafts';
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
  pageOf,
  withNothing,
  type Routes,
} from './support/in-language';

/** Half past ten on Thursday 15 October, at school. */
const NOW = Date.parse('2026-10-15T09:30:00.000Z');

const CLASS = { id: 'c1', name: 'القسم أ', level: 'السنة الأولى', schoolYear: '2026-2027' };
const TERM = {
  id: 't1',
  name: 'الثلاثي الأول',
  schoolYear: '2026-2027',
  startDate: '2026-09-15T00:00:00.000Z',
  endDate: '2026-12-05T00:00:00.000Z',
  isClosed: false,
};

const evaluation = (rest: object = {}) => ({
  id: 'e1',
  title: 'إملاء',
  date: '2026-10-12T00:00:00.000Z',
  maxScore: 12.5,
  classId: 'c1',
  className: CLASS.name,
  subjectId: 's1',
  subjectName: 'لغة',
  subjectEmoji: null,
  gradePeriodId: 't1',
  gradePeriodName: TERM.name,
  schoolYear: '2026-2027',
  isPeriodClosed: false,
  gradeCount: 3,
  ...rest,
});

const pupil = (id: string, leftClass = false) => ({
  id,
  firstName: 'لينا',
  lastName: id,
  leftClass,
});
const sheet = (rest: object = {}) => ({
  evaluation: evaluation(),
  grades: [
    { studentId: 'علي', score: 10 },
    { studentId: 'سعيد', score: 8.5 },
  ],
  pupils: [pupil('علي'), pupil('سعيد', true), pupil('فرح')],
  canEdit: true,
  ...rest,
});

const homework = (rest: object = {}) => ({
  id: 'h1',
  classId: 'c1',
  className: CLASS.name,
  subjectId: null,
  subjectName: 'حساب',
  title: 'تمارين الجمع',
  instructions: 'الصفحة 42',
  attachmentUrl: 'https://assets.klasso.test/a.jpg',
  dueDate: '2026-10-22T00:00:00.000Z',
  createdById: 'user-teacher',
  submissionCount: 4,
  submittedCount: 3,
  createdAt: '',
  updatedAt: '',
  ...rest,
});

const submission = (studentName: string, status: string, inClass = true) => ({
  id: '',
  studentId: studentName,
  studentName,
  inClass,
  status,
  submittedAt: null,
  feedback: null,
});

const refusal = () => json(409, { code: 'REFUSED', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/classes': () => listOf(CLASS),
  'GET /api/subjects': () => listOf({ id: 's1', name: 'لغة', emoji: null, coefficient: 2 }),
  'GET /api/grade-periods': () => listOf(TERM),
  'GET /api/evaluations': () =>
    pageOf(evaluation(), evaluation({ id: 'e2', isPeriodClosed: true, gradeCount: 1 })),
  'GET /api/evaluations/e1': () => json(200, sheet()),
  'GET /api/evaluations/my-classes': () =>
    json(200, [
      {
        classId: 'c1',
        className: CLASS.name,
        subjectName: 'لغة',
        average: 13.5,
        studentCount: 24,
        doneCount: 12,
        period: TERM,
      },
    ]),
  'GET /api/evaluations/admin-perf': () =>
    json(200, [
      {
        classId: 'c1',
        className: CLASS.name,
        studentCount: 1,
        topSubject: 'لغة',
        overall: null,
        period: TERM,
      },
    ]),
  'GET /api/evaluations/my-grades': () => json(200, []),
  'GET /api/homework': () =>
    pageOf(homework(), homework({ id: 'h2', submittedCount: 0, attachmentUrl: null })),
  'GET /api/homework/h1': () =>
    json(200, {
      homework: homework(),
      submissions: [
        submission('علي', 'PENDING'),
        submission('سعيد', 'SUBMITTED'),
        submission('فرح', 'LATE', false),
      ],
    }),
};

const open = (page: ReactElement, routes: Routes = {}, user: AuthUser = TEACHER, language = 'ar') =>
  openFor({ language, user }, page, { ...ROUTES, ...routes });

beforeEach(() => {
  useFakeClock(NOW);
  visit('/pedagogy/evaluations/e1', { id: 'e1' });
});
afterEach(async () => {
  useMarkDrafts.setState({ drafts: {} });
  await backToFrench();
});

const openHomework = () => visit('/pedagogy/homework/h1', { id: 'h1' });

const SCREENS: [name: string, page: ReactElement, user: AuthUser][] = [
  ['the home page of a teacher', <PedagogyScreen key="home" />, TEACHER],
  ['the home page of the direction', <PedagogyScreen key="school" />, DIRECTION],
  ['the home page of a parent', <PedagogyScreen key="parent" />, PARENT],
  ['the assessments', <EvaluationsListScreen key="assessments" />, TEACHER],
  ['the form of an assessment', <NewEvaluationScreen key="new-assessment" />, TEACHER],
  ['a sheet of marks', <GradeEntryScreen key="marks" />, TEACHER],
  ['the homework', <HomeworkListScreen key="homework" />, TEACHER],
  ['the form of homework', <NewHomeworkScreen key="new-homework" />, TEACHER],
  ['the work handed in', <HomeworkDetailScreen key="handed-in" />, TEACHER],
];

describe('in Arabic, no French word is left', () => {
  it.each(SCREENS)('on %s', async (name, page, user) => {
    if (name === 'the work handed in') openHomework();
    const screen = await open(page, {}, user);

    expect(screen.texts().length).toBeGreaterThan(1);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when there is nothing in %s', async (name, page, user) => {
    if (name === 'the work handed in') openHomework();
    const nothing = {
      ...withNothing(ROUTES),
      'GET /api/evaluations/e1': () => json(200, sheet({ pupils: [], grades: [], canEdit: false })),
      'GET /api/homework/h1': () => json(200, { homework: homework(), submissions: [] }),
    };
    const screen = await open(page, nothing, user);

    expect(screen.texts().length).toBeGreaterThan(1);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when %s could not be loaded', async (name, page, user) => {
    if (name === 'the work handed in') openHomework();
    const screen = await open(page, outOfReach(ROUTES), user);

    expect(screen.allByRole('button', RETRY_IN_ARABIC).length).toBeGreaterThan(0);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('while marks are typed, refused and removed', async () => {
    const screen = await open(<GradeEntryScreen />, {
      'PUT /api/evaluations/e1/grades': refusal,
      'DELETE /api/evaluations/e1/grades/سعيد': refusal,
    });
    await screen.type('عدد لينا فرح', '99');
    expect(screen.shows('العدد بين 0 و12,5')).toBe(true);
    await screen.type('عدد لينا فرح', '9,123');
    expect(screen.shows('رقمان بعد الفاصلة على الأكثر')).toBe(true);
    await screen.type('عدد لينا فرح', '9,5');
    expect(screen.shows('عدد واحد لم يُحفظ بعد.')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.press('حفظ الأعداد');
    expect(screen.shows('لم يُحفظ. سبب الرفض.')).toBe(true);
    await screen.type('عدد لينا سعيد', '');
    await screen.press('حفظ الأعداد');
    expect(screen.shows('حذف عدد واحد؟')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('on the marks of a closed term', async () => {
    const screen = await open(<GradeEntryScreen />, {
      'GET /api/evaluations/e1': () =>
        json(200, sheet({ evaluation: evaluation({ isPeriodClosed: true }), canEdit: false })),
    });

    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('in what is missing from an assessment', async () => {
    const screen = await open(<NewEvaluationScreen />, {
      'GET /api/classes': () => listOf(CLASS, { ...CLASS, id: 'c2', schoolYear: '2025-2026' }),
      'POST /api/evaluations': refusal,
    });
    await screen.type('التاريخ', '2026-1');
    await screen.type('العدد الأقصى', '0');
    await screen.press('إنشاء');

    expect(screen.texts()).toEqual(
      expect.arrayContaining(['اختر القسم', 'اختر المادة', 'اختر الفترة', 'أدخل العنوان']),
    );
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.press('القسم. اختر قسمًا…');
    await screen.press('القسم أ (2025-2026)', 'radio');
    expect(screen.shows('ليس لهذا القسم أي فترة مفتوحة.')).toBe(true);
    await screen.type('التاريخ', '2026-02-31');
    await screen.press('إنشاء');
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('in what is missing from homework, or refused', async () => {
    const screen = await open(<NewHomeworkScreen />, { 'POST /api/homework': refusal });
    await screen.type('أجل التسليم', '2026-1');
    await screen.press('إنشاء');
    expect(screen.texts()).toEqual(expect.arrayContaining(['أدخل العنوان', 'أدخل التعليمات']));
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.type('أجل التسليم', '2026-10-20');
    await screen.type('العنوان', 'تمارين');
    await screen.type('التعليمات', 'الصفحة 42');
    await screen.press('إنشاء');
    expect(screen.shows('لم يُحفظ الواجب. سبب الرفض.')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('when what a pupil handed in is not recorded', async () => {
    openHomework();
    const screen = await open(<HomeworkDetailScreen />, {
      'PUT /api/homework/h1/submissions': refusal,
    });
    await screen.press('علي: تم التسليم متأخرًا', 'radio');

    expect(screen.shows('لم يُحفظ «تم التسليم متأخرًا». سبب الرفض.')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);
  });
});

describe('the words chosen', () => {
  it('are those of an English teacher, decimals included', async () => {
    const screen = await open(<GradeEntryScreen />, {}, TEACHER, 'en');
    expect(screen.shows('Marked out of 12.5 · 3 students')).toBe(true);

    await screen.type('Mark of لينا فرح', '9.5');
    expect(screen.field('Mark of لينا فرح').props.value).toBe('9.5');
    expect(screen.shows('1 mark is not saved yet.')).toBe(true);
  });

  it('are those of a Spanish teacher', async () => {
    const screen = await open(<EvaluationsListScreen />, {}, TEACHER, 'es');

    expect(screen.texts()).toEqual(
      expect.arrayContaining(['3 evaluaciones', 'القسم أ · لغة · sobre 12,5']),
    );
    expect(screen.shows('الثلاثي الأول (cerrado) · 12/10/2026 · 1 nota')).toBe(true);
  });
});
