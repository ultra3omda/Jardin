import type { TFunction } from 'i18next';

import { schoolYearOf } from '@ecole-saas/shared';
import type { DashboardOverview, DashboardRegister } from '@/lib/api/dashboard';
import { averageText } from '@/lib/grades/marks';
import { currentIntlLocale } from '@/lib/i18n';
import type fr from '@/lib/i18n/locales/fr';
import { formatAmount } from '@/lib/school/money';

/** What a card of the first screen says. */
export interface Figure {
  /** `null` when there is nothing to count yet: the note then takes its place, and says why. */
  value: string | null;
  note?: string;
}

type ReadFigure = (overview: DashboardOverview, t: TFunction) => Figure;

const notCalled = (t: TFunction): Figure => ({ value: null, note: t('home.notes.notCalled') });
const notKnown = (t: TFunction): Figure => ({ value: null, note: t('home.notes.notKnown') });

function counted(count: number | null, t: TFunction, note?: string): Figure {
  if (count === null) return notKnown(t);
  return { value: count.toLocaleString(currentIntlLocale()), note };
}

/** For the screens that still write in French: elsewhere, a text that counts. */
export function countOf(count: number, one: string, several: string): string {
  return `${count} ${count > 1 ? several : one}`;
}

/** In September the classes of the year are often still to be made: `0 classe` would not say it. */
function classesOfYear({ classesCount, today }: DashboardOverview, t: TFunction): string {
  if (classesCount > 0 || !today) return t('home.notes.classes', { count: classesCount });
  return t('home.notes.noClass', { year: schoolYearOf(today) });
}

const outOfAll = ({ totalStudents }: DashboardOverview, t: TFunction): string =>
  t('home.notes.ofPupils', { count: totalStudents });

function attendance(
  { attendanceRate, classesMarked, classesCount }: DashboardOverview,
  t: TFunction,
): Figure {
  if (attendanceRate === null) return notCalled(t);
  return {
    value: (attendanceRate / 100).toLocaleString(currentIntlLocale(), { style: 'percent' }),
    note: t('home.notes.calledInClasses', { count: classesMarked, total: classesCount }),
  };
}

const REGISTER: [keyof DashboardRegister, keyof (typeof fr)['rollCall']['status']][] = [
  ['present', 'PRESENT'],
  ['late', 'LATE'],
  ['absent', 'ABSENT'],
  ['excused', 'EXCUSED'],
];

/** For the parent of one child a word says more than a number. */
function childAttendance(
  { presentToday, todayAttendance, totalStudents }: DashboardOverview,
  t: TFunction,
): Figure {
  if (presentToday === null) return notCalled(t);
  if (totalStudents > 1) {
    return {
      value: t('common.shownOf', { shown: presentToday, total: totalStudents }),
      note: t('home.notes.childrenPresent'),
    };
  }
  const marked = REGISTER.find(([column]) => todayAttendance[column]);
  return marked ? { value: t(`rollCall.status.${marked[1]}`) } : notCalled(t);
}

function average({ averageGrade, averageTerm }: DashboardOverview, t: TFunction): Figure {
  if (averageGrade !== null) {
    return { value: averageText(averageGrade), note: averageTerm ?? undefined };
  }
  return { value: null, note: t(averageTerm ? 'home.notes.noMark' : 'home.notes.noTerm') };
}

/**
 * How each figure is read from the answer of the API. A figure without an entry here does not
 * compile, so that no card can be added empty. Its name is in `home.figures`.
 */
export const FIGURES = {
  pupils: (overview, t) => counted(overview.totalStudents, t, classesOfYear(overview, t)),

  attendance,
  present: (overview, t) =>
    overview.presentToday === null
      ? notCalled(t)
      : counted(overview.presentToday, t, outOfAll(overview, t)),
  childAttendance,

  average,
  testsToGrade: ({ evalsToGrade }, t) =>
    counted(
      evalsToGrade,
      t,
      t(evalsToGrade ? 'home.notes.marksMissing' : 'home.notes.marksEntered'),
    ),
  lessons: ({ todayLessons }, t) => counted(todayLessons, t),

  journal: (overview, t) => counted(overview.journalToday, t, outOfAll(overview, t)),
  activities: ({ activitiesToday }, t) => counted(activitiesToday, t),

  overdueInvoices: ({ overduePayments, overdueAmount }, t) =>
    counted(
      overduePayments,
      t,
      overdueAmount
        ? t('home.notes.toCollect', { amount: formatAmount(overdueAmount) })
        : t('home.notes.noneLate'),
    ),

  meals: ({ canteenToday }, t) => counted(canteenToday, t, t('home.notes.forToday')),
  buses: ({ busesActive }, t) => counted(busesActive, t, t('home.notes.running')),
  infirmary: ({ infirmaryToday }, t) => counted(infirmaryToday, t, t('home.notes.today')),
} satisfies Record<string, ReadFigure>;

export type FigureId = keyof typeof FIGURES;
