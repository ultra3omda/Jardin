import { refuse } from '@/lib/api/__tests__/fake-school-api';
import type { ClassCards, PupilCard } from '@/lib/api/bulletins';
import type { ChildGrades, Evaluation, GradeSheet, SheetPupil } from '@/lib/api/evaluations';
import type { GradePeriod } from '@/lib/api/grade-periods';
import type { SchoolSubject } from '@/lib/api/subjects';

const CLASS = { id: 'c1', name: 'الثالثة أ', level: 'الثالثة', schoolYear: '2026-2027' };
const LAST_YEAR = { ...CLASS, id: 'c0', name: 'الثانية أ', schoolYear: '2025-2026' };

const term = (id: string, name: string, months: [string, string], isClosed: boolean) => ({
  id,
  name,
  schoolYear: '2026-2027',
  startDate: `${months[0]}T00:00:00.000Z`,
  endDate: `${months[1]}T00:00:00.000Z`,
  isClosed,
});
export const TERMS: GradePeriod[] = [
  term('t1', 'الثلاثي الأول', ['2026-09-15', '2026-12-19'], true),
  term('t2', 'الثلاثي الثاني', ['2027-01-04', '2027-03-20'], false),
  { ...term('t0', 'الثلاثي الثالث', ['2026-04-06', '2026-06-30'], false), schoolYear: '2025-2026' },
];

const SUBJECT: SchoolSubject = {
  id: 'm1',
  name: 'الرياضيات',
  code: null,
  emoji: '📐',
  coefficient: 1.5,
  levels: ['الثالثة'],
  archivedAt: null,
  isUsed: true,
};
const SUBJECTS: SchoolSubject[] = [
  SUBJECT,
  { ...SUBJECT, id: 'm2', name: 'الموسيقى', levels: [], isUsed: false },
  { ...SUBJECT, id: 'm3', name: 'الخط', archivedAt: '2026-10-01T09:00:00.000Z' },
];

const EVALUATION: Evaluation = {
  id: 'e1',
  title: 'الفرض الأول',
  date: '2027-01-15T00:00:00.000Z',
  maxScore: 20,
  classId: CLASS.id,
  className: CLASS.name,
  subjectId: SUBJECT.id,
  subjectName: SUBJECT.name,
  subjectEmoji: SUBJECT.emoji,
  gradePeriodId: 't2',
  gradePeriodName: 'الثلاثي الثاني',
  schoolYear: '2026-2027',
  isPeriodClosed: false,
  gradeCount: 2,
};

const pupil = (id: string, firstName: string, leftClass = false): SheetPupil => ({
  id,
  firstName,
  lastName: 'بن علي',
  leftClass,
});
const SHEET: GradeSheet = {
  classId: CLASS.id,
  className: CLASS.name,
  schoolYear: CLASS.schoolYear,
  periods: TERMS.slice(0, 2),
  period: TERMS[1],
  canEdit: true,
  pupils: [pupil('s1', 'سلمى'), pupil('s2', 'ياسين'), pupil('s3', 'نور', true)],
  evaluations: [
    {
      ...EVALUATION,
      grades: [
        { studentId: 's1', score: 12.5 },
        { studentId: 's3', score: 9 },
      ],
    },
  ],
};

const card = (studentId: string, firstName: string, rest: Partial<PupilCard>): PupilCard => ({
  studentId,
  firstName,
  lastName: 'بن علي',
  leftClass: false,
  status: 'READY',
  average: 13.2,
  issuedAverage: null,
  generatedAt: null,
  ...rest,
});
const ISSUED = { issuedAverage: 12.5, generatedAt: '2027-03-19T23:30:00.000Z' };
const CARDS: ClassCards = {
  classId: CLASS.id,
  className: CLASS.name,
  schoolYear: CLASS.schoolYear,
  periods: TERMS.slice(0, 2),
  period: TERMS[1],
  canIssue: true,
  pupils: [
    card('s1', 'سلمى', { status: 'OUTDATED', ...ISSUED }),
    card('s2', 'ياسين', {}),
    card('s3', 'نور', { status: 'NO_GRADES', average: null }),
  ],
};

const MARKS: ChildGrades = {
  studentId: 's1',
  childName: 'سلمى بن علي',
  className: CLASS.name,
  period: { id: 't2', name: 'الثلاثي الثاني', schoolYear: '2026-2027' },
  subjects: [
    {
      subjectId: 'm1',
      subjectName: 'الرياضيات',
      subjectEmoji: '📐',
      coefficient: 1.5,
      grade: 14.5,
      outOf: 20,
    },
  ],
  average: 14.5,
};

/** What the API answers about marks, in a school where every name is Arabic. */
export const ARABIC_GRADEBOOK = {
  '/api/classes': () => ({ items: [CLASS, LAST_YEAR], total: 2 }),
  '/api/grade-periods': (_url: URL, init?: RequestInit) =>
    init?.method === 'POST' ? refuse(503) : { items: TERMS, total: TERMS.length },
  '/api/subjects': (url: URL, init?: RequestInit) => {
    if (init?.method === 'POST') return refuse(503);
    return { items: url.searchParams.has('includeArchived') ? SUBJECTS : [SUBJECT], total: 1 };
  },
  '/api/evaluations': (_url: URL, init?: RequestInit) =>
    init?.method === 'POST'
      ? refuse(503)
      : {
          items: [EVALUATION, { ...EVALUATION, id: 'e2', isPeriodClosed: true }],
          total: 60,
          page: 1,
          pageSize: 20,
        },
  '/api/evaluations/grid': () => SHEET,
  '/api/evaluations/my-grades': () => [MARKS],
  '/api/bulletins': () => CARDS,
  '/api/bulletins/my-children': () => [
    {
      studentId: 's1',
      studentName: 'سلمى بن علي',
      className: CLASS.name,
      bulletins: [
        {
          gradePeriodId: 't2',
          gradePeriodName: 'الثلاثي الثاني',
          schoolYear: '2026-2027',
          generatedAt: ISSUED.generatedAt,
        },
      ],
    },
  ],
  '/api/students/s1': () => ({
    id: 's1',
    firstName: 'سلمى',
    lastName: 'بن علي',
    classroom: CLASS.name,
    classId: CLASS.id,
  }),
  '/api/students/my-children': () => [
    { id: 's1', firstName: 'سلمى', lastName: 'بن علي', classId: 'c1', className: CLASS.name },
  ],
  '/api/attendance/my-children': () => ({
    items: [
      {
        studentId: 's1',
        studentName: 'سلمى بن علي',
        date: '2026-12-07',
        status: 'LATE',
        notes: null,
      },
    ],
    total: 1,
  }),
};

/** The same school, before the direction has created its terms. */
export const WITHOUT_TERMS = {
  '/api/evaluations/grid': () => ({ ...SHEET, periods: [], period: null, evaluations: [] }),
  '/api/bulletins': () => ({ ...CARDS, periods: [], period: null, pupils: [] }),
  '/api/evaluations/my-grades': () => [{ ...MARKS, period: null, subjects: [], average: null }],
};
