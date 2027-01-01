import type { TFunction } from 'i18next';

import type { StatusRole } from '@klasso/ui-mobile';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType } from '@/lib/auth/types';
import { currentIntlLocale } from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';

/** One thing that waits for somebody on their first screen. */
export interface HandleLine {
  id: string;
  /** How grave it is: the gravest come first. */
  role: Extract<StatusRole, 'negative' | 'caution' | 'info'>;
  title: string;
  detail?: string;
  /** What the line does, in a word: « Voir », « Saisir les notes ». */
  verb: string;
  /** The page about this very subject. */
  route: string;
}

/** No screen shows more: past five, nothing is the most urgent any more. */
const MOST_LINES = 5;
const GRAVEST_FIRST: HandleLine['role'][] = ['negative', 'caution', 'info'];
/** As many names as a line of detail holds. */
const NAMED = 2;

type Read = (overview: DashboardOverview, t: TFunction, school: TenantType) => HandleLine | null;

const counted = (count: number) => count.toLocaleString(currentIntlLocale());

const lateInvoices: Read = ({ overduePayments, overdueAmount }, t) =>
  overduePayments
    ? {
        id: 'lateInvoices',
        role: 'negative',
        title: t('home.toPay.late', { count: overduePayments }),
        detail: overdueAmount
          ? t('home.notes.toCollect', { amount: formatAmount(overdueAmount) })
          : undefined,
        verb: t('home.handle.see'),
        route: '/(app)/manage/unpaid',
      }
    : null;

const absences: Read = ({ attendanceTaken, todayAttendance, absentStudents }, t) => {
  const absent = todayAttendance.absent ?? 0;
  if (!attendanceTaken || absent === 0) return null;
  const names = absentStudents.filter(({ status }) => status === 'ABSENT').map(({ name }) => name);
  return {
    id: 'absences',
    role: 'caution',
    title: t('common.labelled', { label: t('home.register.absent'), value: counted(absent) }),
    detail: names.length > 0 ? listOf(names.slice(0, NAMED)) : undefined,
    verb: t('home.handle.see'),
    route: '/(app)/classes',
  };
};

const registerToCall: Read = ({ attendanceTaken, classesMarked, classesCount }, t) => {
  if (classesCount === 0 || (attendanceTaken && classesMarked >= classesCount)) return null;
  return {
    id: 'register',
    role: 'info',
    title: attendanceTaken
      ? t('home.notes.calledInClasses', { count: classesMarked, total: classesCount })
      : t('home.notes.notCalled'),
    verb: t('home.handle.see'),
    route: '/(app)/classes',
  };
};

const journalsToFill: Read = ({ journalToday, totalStudents }, t, school) => {
  if (school === 'PRIMARY_SCHOOL' || journalToday === null || journalToday >= totalStudents) {
    return null;
  }
  return {
    id: 'journal',
    role: 'info',
    title: t('common.labelled', { label: t('home.figures.journal'), value: counted(journalToday) }),
    detail: t('home.notes.ofPupils', { count: totalStudents }),
    verb: t('home.handle.see'),
    route: '/(app)/life',
  };
};

/** The trial periods and the terms that somebody has to decide about in time. */
const contractsDue: Read = ({ contractsDue: count }, t) =>
  count
    ? {
        id: 'contractsDue',
        role: 'info',
        title: t('home.handle.contractsDue', { count }),
        detail: t('home.handle.contractsDueText'),
        verb: t('home.handle.see'),
        route: '/(app)/manage/hr?tab=contracts',
      }
    : null;

const marksToEnter: Read = ({ evalsToGrade }, t) =>
  evalsToGrade
    ? {
        id: 'marks',
        role: 'caution',
        title: t('common.labelled', {
          label: t('home.figures.testsToGrade'),
          value: counted(evalsToGrade),
        }),
        detail: t('home.notes.marksMissing'),
        verb: t('home.toDo.enterMarks'),
        route: '/(app)/pedagogy/evaluations',
      }
    : null;

const lessonsOfTheDay: Read = ({ todayLessons }, t) =>
  todayLessons
    ? {
        id: 'lessons',
        role: 'info',
        title: t('common.labelled', {
          label: t('home.figures.lessons'),
          value: counted(todayLessons),
        }),
        verb: t('home.handle.see'),
        route: '/(app)/classes/schedule',
      }
    : null;

function linesOf(reads: Read[], overview: DashboardOverview, t: TFunction, school: TenantType) {
  return reads
    .map((read) => read(overview, t, school))
    .filter((line): line is HandleLine => line !== null)
    .sort((a, b) => GRAVEST_FIRST.indexOf(a.role) - GRAVEST_FIRST.indexOf(b.role))
    .slice(0, MOST_LINES);
}

/** What asks for the attention of the direction today, read from the figures it already has. */
export function toHandleByDirection(
  overview: DashboardOverview,
  t: TFunction,
  school: TenantType,
): HandleLine[] {
  const reads = [lateInvoices, absences, registerToCall, journalsToFill, contractsDue];
  return linesOf(reads, overview, t, school);
}

/**
 * What a teacher still has to do, beside the lines of their classes. At a nursery each class
 * says where its journals stand. A mixed school does not say which of its classes keep one: its
 * teachers read the count of the school, as their first screen always gave it.
 */
export function toDoByTeacher(
  overview: DashboardOverview,
  t: TFunction,
  school: TenantType,
): HandleLine[] {
  const reads = [marksToEnter, lessonsOfTheDay, ...(school === 'MIXED' ? [journalsToFill] : [])];
  return linesOf(reads, overview, t, school);
}
