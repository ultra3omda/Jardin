/** What is taught in the primary school, by whom, and in which week. */
import { addDays, isSchoolDay, weekdayOf } from '../demo-clock';
import type { DemoClass, DemoLevel, DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

interface SubjectPlan {
  name: string;
  code: string;
  emoji: string;
  coefficient: number;
  levels: DemoLevel[];
  /** The account of its teacher, or one for each class. */
  teacher: string | Record<string, string>;
  /** Elsewhere than in the room of the class. */
  room?: string;
  /** Sport is not marked. */
  isGraded: boolean;
}

const EVERY_LEVEL: DemoLevel[] = ['CP', 'CE1', 'CE2'];

/** Each subject under the letter it has in the timetable below. */
const SUBJECTS = {
  A: {
    name: 'Arabe',
    code: 'AR',
    emoji: '✍️',
    coefficient: 4,
    levels: EVERY_LEVEL,
    teacher: 'prof.ar',
    isGraded: true,
  },
  F: {
    name: 'Français',
    code: 'FR',
    emoji: '📖',
    coefficient: 4,
    levels: EVERY_LEVEL,
    teacher: { cpa: 'prof', ce1b: 'prof', ce2a: 'prof.fr' },
    isGraded: true,
  },
  M: {
    name: 'Mathématiques',
    code: 'MATH',
    emoji: '🔢',
    coefficient: 4,
    levels: EVERY_LEVEL,
    teacher: 'prof.math',
    isGraded: true,
  },
  S: {
    name: 'Éveil scientifique',
    code: 'SCI',
    emoji: '🔬',
    coefficient: 2,
    levels: EVERY_LEVEL,
    teacher: 'prof.sci',
    isGraded: true,
  },
  G: {
    name: 'Anglais',
    code: 'EN',
    emoji: '💬',
    coefficient: 2,
    levels: ['CE1', 'CE2'],
    teacher: 'prof.fr',
    isGraded: true,
  },
  H: {
    name: 'Histoire-Géographie',
    code: 'HG',
    emoji: '🌍',
    coefficient: 1,
    levels: ['CE2'],
    teacher: 'prof.fr',
    isGraded: true,
  },
  P: {
    name: 'Éducation physique',
    code: 'EPS',
    emoji: '🤸',
    coefficient: 1,
    levels: EVERY_LEVEL,
    teacher: 'prof.sci',
    room: 'Cour',
    isGraded: false,
  },
} satisfies Record<string, SubjectPlan>;

export type SubjectKey = keyof typeof SUBJECTS;

const SUBJECT_KEYS = Object.keys(SUBJECTS) as SubjectKey[];

const HOURS = [
  ['08:00', '09:00'],
  ['09:00', '10:00'],
  ['10:15', '11:15'],
  ['11:15', '12:15'],
  ['13:30', '14:30'],
  ['14:30', '15:30'],
];

/** The classes in the order of the letters below. */
const CLASS_KEYS = ['cpa', 'ce1b', 'ce2a'];

/**
 * Monday to Saturday, hour by hour: the letter of what each class learns then. No
 * teacher is ever in two rooms at once.
 */
const WEEK = [
  'FMA FAM MFF ASF SAG AFS',
  'AFM AFM FMA MGA PAF FPH',
  'FMA MFA AMF AFS SAF FAP',
  'MFA MAF FAM AGM PMA FSG',
  'AMF AFM FAS MAH SGA PFA',
  'FAM AMG MPA',
];

/** Without a teacher named class by class, the same one goes to all of them. */
export function teacherOf(key: SubjectKey, classKey: string): string {
  const { teacher }: SubjectPlan = SUBJECTS[key];
  return typeof teacher === 'string' ? teacher : teacher[classKey];
}

export interface TaughtSubject {
  key: SubjectKey;
  id: string;
  name: string;
  coefficient: number;
  isGraded: boolean;
  teacherId: string;
}

/** The subjects of a class, each with the teacher the class has for it. */
export function subjectsOf(school: DemoSchool, group: DemoClass): TaughtSubject[] {
  return SUBJECT_KEYS.filter((key) =>
    (SUBJECTS[key].levels as DemoLevel[]).includes(group.level),
  ).map((key) => ({
    key,
    id: subjectId(school, key),
    name: SUBJECTS[key].name,
    coefficient: SUBJECTS[key].coefficient,
    isGraded: SUBJECTS[key].isGraded,
    teacherId: school.accountId(teacherOf(key, group.key)),
  }));
}

/** The first day from this one on which a class has a subject. */
export function lessonDayFrom(day: string, key: SubjectKey, group: DemoClass): string {
  return lessonDay(day, key, group, 1);
}

/** The last day up to this one on which a class had a subject. */
export function lessonDayBefore(day: string, key: SubjectKey, group: DemoClass): string {
  return lessonDay(day, key, group, -1);
}

function lessonDay(day: string, key: SubjectKey, group: DemoClass, step: 1 | -1): string {
  const weekdays = weekdaysOf(key, group);
  let date = day;
  while (!weekdays.has(weekdayOf(date)) || !isSchoolDay(date)) date = addDays(date, step);
  return date;
}

/** The days of the week (1 for Monday) on which a class has a subject. */
function weekdaysOf(key: SubjectKey, { key: classKey }: DemoClass): ReadonlySet<number> {
  const position = CLASS_KEYS.indexOf(classKey);
  const hasLesson = (day: string): boolean => day.split(' ').some((hour) => hour[position] === key);
  return new Set(WEEK.flatMap((day, i) => (hasLesson(day) ? [i + 1] : [])));
}

const subjectId = (school: DemoSchool, key: SubjectKey): string =>
  school.rowId('sub', SUBJECTS[key].code);

export function subjectRows(school: DemoSchool): SchoolRows {
  const taught = school.classes.flatMap((group) => subjectsOf(school, group));
  const qualified = new Map(
    taught.map(({ id, teacherId }) => [`${teacherId} ${id}`, { id, teacherId }]),
  );
  return {
    Subject: SUBJECT_KEYS.map((key) => {
      const { name, code, emoji, coefficient, levels } = SUBJECTS[key];
      return { id: subjectId(school, key), name, code, emoji, coefficient, levels };
    }),
    TeacherSubject: [...qualified.values()].map(({ id, teacherId }) => ({
      id: school.rowId('skill', teacherId, id),
      teacherUserId: teacherId,
      subjectId: id,
    })),
    ClassTeacher: school.classes.flatMap((group) => teamRows(school, group)),
    TimeSlot: school.classes.flatMap((group) => lessonRows(school, group)),
  };
}

/** The teacher in charge is named once, for the subject they teach most. */
function teamRows(school: DemoSchool, group: DemoClass): RowOf<'ClassTeacher'>[] {
  const subjects = subjectsOf(school, group);
  const main = subjects.find(({ teacherId }) => teacherId === group.teacherId);
  return subjects.map(({ id, name, teacherId }) => ({
    id: school.rowId('team', group.key, id),
    classId: group.id,
    teacherUserId: teacherId,
    subject: name,
    isMainTeacher: id === main?.id,
  }));
}

function lessonRows(school: DemoSchool, group: DemoClass): RowOf<'TimeSlot'>[] {
  const position = CLASS_KEYS.indexOf(group.key);
  return WEEK.flatMap((day, i) =>
    day.split(' ').map((hour, period) => {
      const key = hour[position] as SubjectKey;
      const { name, room }: SubjectPlan = SUBJECTS[key];
      const [periodStart, periodEnd] = HOURS[period];
      return {
        id: school.rowId('slot', group.key, i + 1, periodStart),
        classId: group.id,
        dayOfWeek: i + 1,
        periodStart,
        periodEnd,
        subject: name,
        teacherUserId: school.accountId(teacherOf(key, group.key)),
        room: room ?? group.room,
      };
    }),
  );
}
