import { schoolYearOf } from '@ecole-saas/shared';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import type { DashboardOverview, DashboardRegister } from '@/lib/api/dashboard';
import { averageText } from '@/lib/grades/score-input';
import { countStudents } from '@/lib/school/count-students';
import type { SchoolTerms } from '@/lib/school/use-school-terms';
import { countOf } from '@/lib/ui/count-of';
import { amountText, formatMoney } from '@/lib/ui/format-money';

const STATUS_WORDS: Record<AttendanceStatus, string> = {
  PRESENT: 'Présent',
  ABSENT: 'Absent',
  LATE: 'Retard',
  EXCUSED: 'Excusé',
};

/** What a card of the first screen says. */
export interface Figure {
  /** `null` when there is nothing to count yet: the note then takes its place, and says why. */
  value: string | null;
  note?: string;
}

type ReadFigure = (overview: DashboardOverview, terms: SchoolTerms) => Figure;

const NOT_CALLED: Figure = { value: null, note: 'Appel non fait' };
const NOT_KNOWN: Figure = { value: null, note: 'Chiffre indisponible' };

function counted(count: number | null, note?: string): Figure {
  return count === null ? NOT_KNOWN : { value: String(count), note };
}

const classes = (count: number, terms: SchoolTerms) =>
  countOf(count, terms.class.toLowerCase(), terms.classes.toLowerCase());

/** In September the classes of the year are often still to be made: `0 classe` would not say it. */
function classesOfYear({ classesCount, today }: DashboardOverview, terms: SchoolTerms): string {
  if (classesCount > 0 || !today) return classes(classesCount, terms);
  return `Pas de ${terms.class.toLowerCase()} en ${schoolYearOf(today)}`;
}

const REGISTER: [keyof DashboardRegister, AttendanceStatus][] = [
  ['present', 'PRESENT'],
  ['late', 'LATE'],
  ['absent', 'ABSENT'],
  ['excused', 'EXCUSED'],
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
  return marked ? { value: STATUS_WORDS[marked[1]] } : NOT_CALLED;
}

function amountDue({ amountDue: due, pendingPayments, overduePayments }: DashboardOverview) {
  if (due === null) return NOT_KNOWN;
  if (!pendingPayments) return { value: '0', note: 'Aucune facture à régler' };
  const late = overduePayments
    ? `, dont ${countOf(overduePayments, 'facture', 'factures')} en retard`
    : '';
  return { value: amountText(due), note: `TND${late}` };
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
  pupils: (overview, terms) => counted(overview.totalStudents, classesOfYear(overview, terms)),
  children: ({ totalStudents }) => counted(totalStudents),

  attendance: ({ attendanceRate, classesMarked, classesCount }, terms) =>
    attendanceRate === null
      ? NOT_CALLED
      : {
          value: `${attendanceRate} %`,
          note: `Appel fait dans ${classes(classesMarked, terms)} sur ${classesCount}`,
        },
  present: ({ presentToday, totalStudents }, terms) =>
    presentToday === null
      ? NOT_CALLED
      : counted(presentToday, `sur ${countStudents(totalStudents, terms)}`),
  childAttendance,

  average,
  newGrades: ({ newGrades }) => counted(newGrades, 'Ces 14 derniers jours'),
  testsToGrade: ({ evalsToGrade }) =>
    counted(evalsToGrade, evalsToGrade ? 'Il y manque des notes' : 'Toutes les notes sont saisies'),
  lessons: ({ todayLessons }) => counted(todayLessons),

  journal: ({ journalToday, totalStudents }, terms) =>
    counted(journalToday, `sur ${countStudents(totalStudents, terms)}`),
  photos: ({ photosToday }) => counted(photosToday),
  activities: ({ activitiesToday }) => counted(activitiesToday),

  overdueInvoices: ({ overduePayments, overdueAmount }) =>
    counted(
      overduePayments,
      overdueAmount ? `${formatMoney(overdueAmount)} à recouvrer` : 'Aucune échéance dépassée',
    ),
  amountDue,

  meals: ({ canteenToday }) => counted(canteenToday, 'pour aujourd’hui'),
  buses: ({ busesActive }) => counted(busesActive, 'en service'),
  infirmary: ({ infirmaryToday }) => counted(infirmaryToday, 'aujourd’hui'),
} satisfies Record<string, ReadFigure>;

export type FigureId = keyof typeof FIGURES;
