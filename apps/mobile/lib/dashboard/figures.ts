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

/** What a figure is said with. */
export interface HomeWords {
  t: TFunction;
  /** Children are counted in groups at the nursery, pupils in classes elsewhere. */
  isNursery: boolean;
}

type ReadFigure = (overview: DashboardOverview, words: HomeWords) => Figure;

const notCalled = ({ t }: HomeWords): Figure => ({ value: null, note: t('home.notes.notCalled') });
const notKnown = ({ t }: HomeWords): Figure => ({ value: null, note: t('home.notes.notKnown') });

function counted(count: number | null, words: HomeWords, note?: string): Figure {
  if (count === null) return notKnown(words);
  return { value: count.toLocaleString(currentIntlLocale()), note };
}

/** For the screens that still write in French: elsewhere, a text that counts. */
export function countOf(count: number, one: string, several: string): string {
  return `${count} ${count > 1 ? several : one}`;
}

/** In September the classes of the year are often still to be made: `0 classe` would not say it. */
function classesOfYear(
  { classesCount, today }: DashboardOverview,
  { t, isNursery }: HomeWords,
): string {
  if (classesCount > 0 || !today) {
    return t(isNursery ? 'home.notes.groups' : 'home.notes.classes', { count: classesCount });
  }
  const year = schoolYearOf(today);
  return t(isNursery ? 'home.notes.noGroup' : 'home.notes.noClass', { year });
}

function outOfAll({ totalStudents }: DashboardOverview, { t, isNursery }: HomeWords): string {
  return t(isNursery ? 'home.notes.ofChildren' : 'home.notes.ofPupils', { count: totalStudents });
}

function attendance(
  { attendanceRate, classesMarked, classesCount }: DashboardOverview,
  words: HomeWords,
): Figure {
  if (attendanceRate === null) return notCalled(words);
  const { t, isNursery } = words;
  const called = { count: classesMarked, total: classesCount };
  return {
    value: (attendanceRate / 100).toLocaleString(currentIntlLocale(), { style: 'percent' }),
    note: t(isNursery ? 'home.notes.calledInGroups' : 'home.notes.calledInClasses', called),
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
  words: HomeWords,
): Figure {
  const { t } = words;
  if (presentToday === null) return notCalled(words);
  if (totalStudents > 1) {
    return {
      value: t('common.shownOf', { shown: presentToday, total: totalStudents }),
      note: t('home.notes.childrenPresent'),
    };
  }
  const marked = REGISTER.find(([column]) => todayAttendance[column]);
  return marked ? { value: t(`rollCall.status.${marked[1]}`) } : notCalled(words);
}

function average({ averageGrade, averageTerm }: DashboardOverview, { t }: HomeWords): Figure {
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
  pupils: (overview, words) =>
    counted(overview.totalStudents, words, classesOfYear(overview, words)),

  attendance,
  present: (overview, words) =>
    overview.presentToday === null
      ? notCalled(words)
      : counted(overview.presentToday, words, outOfAll(overview, words)),
  childAttendance,

  average,
  testsToGrade: ({ evalsToGrade }, words) =>
    counted(
      evalsToGrade,
      words,
      words.t(evalsToGrade ? 'home.notes.marksMissing' : 'home.notes.marksEntered'),
    ),
  lessons: ({ todayLessons }, words) => counted(todayLessons, words),

  journal: (overview, words) => counted(overview.journalToday, words, outOfAll(overview, words)),
  activities: ({ activitiesToday }, words) => counted(activitiesToday, words),

  overdueInvoices: ({ overduePayments, overdueAmount }, words) =>
    counted(
      overduePayments,
      words,
      overdueAmount
        ? words.t('home.notes.toCollect', { amount: formatAmount(overdueAmount) })
        : words.t('home.notes.noneLate'),
    ),

  meals: ({ canteenToday }, words) => counted(canteenToday, words, words.t('home.notes.forToday')),
  buses: ({ busesActive }, words) => counted(busesActive, words, words.t('home.notes.running')),
  infirmary: ({ infirmaryToday }, words) =>
    counted(infirmaryToday, words, words.t('home.notes.today')),
} satisfies Record<string, ReadFigure>;

export type FigureId = keyof typeof FIGURES;
