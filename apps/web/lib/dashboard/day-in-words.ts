import type { DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';

import type { HomeWords } from './use-home-words';

type Tell = (overview: DashboardOverview, words: HomeWords) => (string | null)[];

const SUNDAY = 0;
const isSunday = (day: string | null) => day !== null && new Date(day).getUTCDay() === SUNDAY;

/** Whether somebody is there to be called: neither on a Sunday nor in a school that is still empty. */
const isRegisterExpected = ({ today, totalStudents, classesCount }: DashboardOverview) =>
  !isSunday(today) && totalStudents !== 0 && classesCount !== 0;

/** Who is missing; that the register waits is only said when one is expected. */
function register(overview: DashboardOverview, { t }: HomeWords): string | null {
  const { attendanceTaken, todayAttendance, classesMarked, classesCount } = overview;
  if (!attendanceTaken) return isRegisterExpected(overview) ? t('absences.notCalled') : null;
  const { absent, late, excused } = todayAttendance;
  const missing = (absent ?? 0) + (late ?? 0);
  if (missing > 0) return t('toDo.absences', { count: missing });
  // « Personne ne manque » would speak for the classes that are still to be called.
  if (classesMarked < classesCount) {
    return t('notes.calledIn', { count: classesMarked, total: classesCount });
  }
  return excused ? null : t('absences.nobody');
}

function lateInvoices({ overduePayments }: DashboardOverview, { t }: HomeWords): string | null {
  if (overduePayments === null) return null;
  return overduePayments > 0
    ? t('toDo.lateInvoices', { count: overduePayments })
    : t('notes.noneLate');
}

const direction: Tell = (overview, words) => [
  register(overview, words),
  lateInvoices(overview, words),
];

const team: Tell = (overview, words) => [register(overview, words)];

const teacher: Tell = ({ todayLessons, evalsToGrade }, { t }) => [
  todayLessons === null ? null : t('summary.lessons', { count: todayLessons }),
  evalsToGrade ? t('summary.toGrade', { count: evalsToGrade }) : null,
];

/** Without a lesson today, a teacher of a mixed school may well be an educator of its nursery. */
const teacherOfBoth: Tell = (overview, words) =>
  (overview.todayLessons ? teacher : team)(overview, words);

/**
 * What is new about their child first, what is left to pay after. A mixed school has marks and
 * photos: each family is told about those that came, whichever side their child is on.
 */
const parent =
  (school: TenantType | null): Tell =>
  ({ newGrades, photosToday, pendingPayments }, { t }) => {
    const marks = school !== 'KINDERGARTEN' && newGrades;
    const photos = (school === 'KINDERGARTEN' || school === 'MIXED') && photosToday;
    const toTell = [
      marks ? t('summary.newGrades', { count: marks }) : null,
      photos ? t('summary.newPhotos', { count: photos }) : null,
      pendingPayments ? t('toDo.invoicesToPay', { count: pendingPayments }) : null,
    ];
    const isUpToDate = pendingPayments === 0 && toTell.every((part) => part === null);
    return isUpToDate ? [t('summary.upToDate')] : toTell;
  };

function tellerOf(role: UserRole, school: TenantType | null): Tell {
  if (role === 'SCHOOL_ADMIN') return direction;
  if (role === 'PARENT') return parent(school);
  if (role !== 'TEACHER' || school === 'KINDERGARTEN') return team;
  return school === 'MIXED' ? teacherOfBoth : teacher;
}

const asSentence = (words: string) => (words.endsWith('.') ? words : `${words}.`);

/**
 * The day in a sentence or two, under the greeting: what the person would ask first. `null` when
 * nothing of it is known.
 */
export function dayInWords(
  { role, school }: { role: UserRole; school: TenantType | null },
  overview: DashboardOverview,
  words: HomeWords,
): string | null {
  const told = tellerOf(role, school)(overview, words);
  return told.flatMap((part) => (part ? [asSentence(part)] : [])).join(' ') || null;
}
