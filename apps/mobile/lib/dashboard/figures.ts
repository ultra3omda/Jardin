import { schoolYearOf } from '@ecole-saas/shared';

import type { DashboardOverview, DashboardRegister } from '@/lib/api/dashboard';
import { averageText } from '@/lib/grades/marks';
import { formatAmount } from '@/lib/school/money';

/** What a card of the first screen says. */
export interface Figure {
  /** `null` when there is nothing to count yet: the note then takes its place, and says why. */
  value: string | null;
  note?: string;
}

/** Children are counted in sections at the nursery, pupils in classes elsewhere. */
type ReadFigure = (overview: DashboardOverview, isNursery: boolean) => Figure;

const NOT_CALLED: Figure = { value: null, note: 'Appel non fait' };
const NOT_KNOWN: Figure = { value: null, note: 'Chiffre indisponible' };

function counted(count: number | null, note?: string): Figure {
  return count === null ? NOT_KNOWN : { value: String(count), note };
}

export function countOf(count: number, one: string, several: string): string {
  return `${count} ${count > 1 ? several : one}`;
}

function classes(count: number, isNursery: boolean): string {
  return isNursery ? countOf(count, 'section', 'sections') : countOf(count, 'classe', 'classes');
}

/** In September the classes of the year are often still to be made: `0 classe` would not say it. */
function classesOfYear({ classesCount, today }: DashboardOverview, isNursery: boolean): string {
  if (classesCount > 0 || !today) return classes(classesCount, isNursery);
  return `Pas de ${isNursery ? 'section' : 'classe'} en ${schoolYearOf(today)}`;
}

function outOfAll({ totalStudents }: DashboardOverview, isNursery: boolean): string {
  const [one, several] = isNursery ? ['enfant', 'enfants'] : ['élève', 'élèves'];
  return `sur ${countOf(totalStudents, one, several)}`;
}

const REGISTER: [keyof DashboardRegister, string][] = [
  ['present', 'Présent'],
  ['late', 'Retard'],
  ['absent', 'Absent'],
  ['excused', 'Excusé'],
];

/** For the parent of one child a word says more than a number. */
function childAttendance({
  presentToday,
  todayAttendance,
  totalStudents,
}: DashboardOverview): Figure {
  if (presentToday === null) return NOT_CALLED;
  if (totalStudents > 1) {
    return { value: `${presentToday} sur ${totalStudents}`, note: 'enfants présents' };
  }
  const marked = REGISTER.find(([column]) => todayAttendance[column]);
  return marked ? { value: marked[1] } : NOT_CALLED;
}

function average({ averageGrade, averageTerm }: DashboardOverview): Figure {
  if (averageGrade !== null) {
    return { value: averageText(averageGrade), note: averageTerm ?? undefined };
  }
  return { value: null, note: averageTerm ? 'Pas encore de note' : 'Aucune période en cours' };
}

/**
 * How each figure is read from the answer of the API. A figure without an entry here does not
 * compile, so that no card can be added empty.
 */
export const FIGURES = {
  pupils: (overview, isNursery) =>
    counted(overview.totalStudents, classesOfYear(overview, isNursery)),

  attendance: ({ attendanceRate, classesMarked, classesCount }, isNursery) =>
    attendanceRate === null
      ? NOT_CALLED
      : {
          value: `${attendanceRate} %`,
          note: `Appel fait dans ${classes(classesMarked, isNursery)} sur ${classesCount}`,
        },
  present: (overview, isNursery) =>
    overview.presentToday === null
      ? NOT_CALLED
      : counted(overview.presentToday, outOfAll(overview, isNursery)),
  childAttendance,

  average,
  testsToGrade: ({ evalsToGrade }) =>
    counted(evalsToGrade, evalsToGrade ? 'Il y manque des notes' : 'Toutes les notes sont saisies'),
  lessons: ({ todayLessons }) => counted(todayLessons),

  journal: (overview, isNursery) => counted(overview.journalToday, outOfAll(overview, isNursery)),
  activities: ({ activitiesToday }) => counted(activitiesToday),

  overdueInvoices: ({ overduePayments, overdueAmount }) =>
    counted(
      overduePayments,
      overdueAmount ? `${formatAmount(overdueAmount)} à recouvrer` : 'Aucune échéance dépassée',
    ),

  meals: ({ canteenToday }) => counted(canteenToday, 'pour aujourd’hui'),
  buses: ({ busesActive }) => counted(busesActive, 'en service'),
  infirmary: ({ infirmaryToday }) => counted(infirmaryToday, 'aujourd’hui'),
} satisfies Record<string, ReadFigure>;

export type FigureId = keyof typeof FIGURES;
