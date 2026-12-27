import { schoolYearOf } from '@ecole-saas/shared';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import type { DashboardOverview, DashboardRegister } from '@/lib/api/dashboard';

import type { HomeWords } from './use-home-words';

/** What a card of the first screen says. */
export interface Figure {
  /** `null` when there is nothing to count yet: the note then takes its place, and says why. */
  value: string | null;
  note?: string;
  /** Both in one sentence, where one after the other they are not one to who hears them. */
  said?: string;
  /** How much of the whole it is, from 0 to 1, when it is a part of one: a gauge shows it. */
  share?: number;
  /** Longer than any count: at the same size, it would come out of its card on a phone. */
  isAmount?: boolean;
}

type ReadFigure = (overview: DashboardOverview, words: HomeWords) => Figure;

/** Dinars are counted in thousandths. */
const DINARS = { minimumFractionDigits: 3, maximumFractionDigits: 3 };

/** The averages of a school are out of twenty. */
const BEST_AVERAGE = 20;

const notCalled = ({ t }: HomeWords): Figure => ({ value: null, note: t('notes.notCalled') });
const notKnown = ({ t }: HomeWords): Figure => ({ value: null, note: t('notes.notKnown') });

/** `undefined` when there is no whole to be a part of. */
const shareOf = (part: number | null, whole: number): number | undefined =>
  part === null || whole <= 0 ? undefined : Math.min(1, Math.max(0, part / whole));

function counted(count: number | null, words: HomeWords, note?: string): Figure {
  return count === null ? notKnown(words) : { value: words.formats.number(count), note };
}

const pupils: ReadFigure = (overview, words) =>
  counted(overview.totalStudents, words, classesOfYear(overview, words));

/** In September the classes of the year are often still to be made: `0 classe` would not say it. */
function classesOfYear({ classesCount, today }: DashboardOverview, { t }: HomeWords): string {
  if (classesCount > 0 || !today) return t('notes.classes', { count: classesCount });
  return t('notes.noClass', { year: schoolYearOf(today) });
}

const REGISTER: [keyof DashboardRegister, AttendanceStatus][] = [
  ['present', 'PRESENT'],
  ['late', 'LATE'],
  ['absent', 'ABSENT'],
  ['excused', 'EXCUSED'],
];

/** How the only child of a register was marked, once they were. */
export function markedIn(register: DashboardRegister): AttendanceStatus | null {
  return REGISTER.find(([column]) => register[column])?.[1] ?? null;
}

/** For the parent of one child a word says more than a number. */
function childAttendance(
  { presentToday, todayAttendance, totalStudents }: DashboardOverview,
  words: HomeWords,
): Figure {
  const { t, status } = words;
  if (presentToday === null) return notCalled(words);
  if (totalStudents > 1) {
    return {
      value: t('notes.outOf', { count: presentToday, total: totalStudents }),
      note: t('notes.childrenPresent'),
      share: shareOf(presentToday, totalStudents),
    };
  }
  const marked = markedIn(todayAttendance);
  return marked ? { value: status(marked) } : notCalled(words);
}

/** The currency is in the note: next to such a long number, it would come out of the card. */
function amountDue(
  { amountDue: due, pendingPayments, overduePayments }: DashboardOverview,
  words: HomeWords,
): Figure {
  const { t, formats } = words;
  if (due === null) return notKnown(words);
  if (!pendingPayments) return counted(0, words, t('notes.nothingDue'));
  const currency = t('notes.currency');
  const amount = formats.money(due);
  const value = formats.number(due, DINARS);
  if (!overduePayments) return { value, note: currency, said: amount, isAmount: true };
  return {
    value,
    isAmount: true,
    note: t('notes.currencyLate', { currency, count: overduePayments }),
    said: t('toDo.amountLate', { amount, count: overduePayments }),
  };
}

function average(
  { averageGrade, averageTerm }: DashboardOverview,
  { t, formats }: HomeWords,
): Figure {
  if (averageGrade !== null) {
    return {
      value: formats.average(averageGrade),
      note: averageTerm ?? undefined,
      share: shareOf(averageGrade, BEST_AVERAGE),
    };
  }
  return { value: null, note: averageTerm ? t('notes.noMark') : t('notes.noTerm') };
}

/**
 * How each figure is read from the answer of the API. A figure without an entry here does not
 * compile, so that no card can be added empty. Its name is in `home.figures`.
 */
export const FIGURES = {
  pupils,
  /** The same for somebody who teaches: only theirs are counted. */
  ownPupils: pupils,

  attendance: ({ attendanceRate, classesMarked, classesCount }, words) =>
    attendanceRate === null
      ? notCalled(words)
      : {
          value: words.formats.number(attendanceRate / 100, { style: 'percent' }),
          note: words.t('notes.calledIn', { count: classesMarked, total: classesCount }),
          share: shareOf(attendanceRate, 100),
        },
  present: ({ presentToday, totalStudents }, words) =>
    presentToday === null
      ? notCalled(words)
      : {
          ...counted(presentToday, words, words.t('notes.ofChildren', { count: totalStudents })),
          share: shareOf(presentToday, totalStudents),
        },
  childAttendance,

  average,
  newGrades: ({ newGrades }, words) => counted(newGrades, words, words.t('notes.lastDays')),
  testsToGrade: ({ evalsToGrade }, words) =>
    counted(
      evalsToGrade,
      words,
      evalsToGrade ? words.t('notes.marksMissing') : words.t('notes.marksEntered'),
    ),
  lessons: ({ todayLessons }, words) => counted(todayLessons, words),

  journal: ({ journalToday, totalStudents }, words) => ({
    ...counted(journalToday, words, words.t('notes.ofChildren', { count: totalStudents })),
    share: shareOf(journalToday, totalStudents),
  }),
  photos: ({ photosToday }, words) => counted(photosToday, words),
  activities: ({ activitiesToday }, words) => counted(activitiesToday, words),

  overdueInvoices: ({ overduePayments, overdueAmount }, words) =>
    counted(
      overduePayments,
      words,
      overdueAmount
        ? words.t('notes.toCollect', { amount: words.formats.money(overdueAmount) })
        : words.t('notes.noneLate'),
    ),
  amountDue,

  meals: ({ canteenToday }, words) => counted(canteenToday, words, words.t('notes.forToday')),
  buses: ({ busesActive }, words) => counted(busesActive, words, words.t('notes.running')),
  infirmary: ({ infirmaryToday }, words) => counted(infirmaryToday, words, words.t('notes.today')),
} satisfies Record<string, ReadFigure>;

export type FigureId = keyof typeof FIGURES;
