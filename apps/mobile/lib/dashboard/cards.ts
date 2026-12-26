import type { TenantType, UserRole } from '@/lib/auth/types';
import type fr from '@/lib/i18n/locales/fr';
import type { FigureId } from './figures';

export interface FigureCard {
  figure: FigureId;
  /** What it is called in `home.figures`, when the figure alone does not say who is counted. */
  name?: keyof (typeof fr)['home']['figures'];
  /** The screen that lists what the card counts, when the phone has one. */
  route?: string;
}

const CHILDREN_PRESENT: FigureCard = {
  figure: 'present',
  route: '/(app)/classes',
};
const JOURNAL: FigureCard = {
  figure: 'journal',
  route: '/(app)/life',
};

const DIRECTION_OF_A_PRIMARY: FigureCard[] = [
  {
    figure: 'pupils',
    route: '/(app)/students',
  },
  {
    figure: 'attendance',
    route: '/(app)/classes',
  },
  {
    figure: 'overdueInvoices',
    route: '/(app)/manage/finance',
  },
  {
    figure: 'average',
    route: '/(app)/pedagogy',
  },
];

const DIRECTION_OF_A_NURSERY: FigureCard[] = [
  {
    figure: 'pupils',
    route: '/(app)/students',
  },
  CHILDREN_PRESENT,
  JOURNAL,
  {
    figure: 'activities',
    route: '/(app)/manage/activities',
  },
];

const TEACHER_OF_A_PRIMARY: FigureCard[] = [
  {
    figure: 'pupils',
    name: 'ownPupils',
    route: '/(app)/students',
  },
  {
    figure: 'testsToGrade',
    route: '/(app)/pedagogy/evaluations',
  },
  {
    figure: 'lessons',
    route: '/(app)/classes/schedule',
  },
];

const EDUCATOR: FigureCard[] = [
  {
    figure: 'pupils',
    name: 'ownPupils',
    route: '/(app)/students',
  },
  CHILDREN_PRESENT,
  JOURNAL,
];

const STAFF: FigureCard[] = [
  {
    figure: 'meals',
    route: '/(app)/manage/canteen',
  },
  {
    figure: 'buses',
    route: '/(app)/manage/transport',
  },
  // The phone has the health records of the pupils, not the list of the visits.
  {
    figure: 'infirmary',
  },
];

/** Before the journal of the day, which tells the rest. */
const PARENT_OF_A_NURSERY: FigureCard[] = [
  {
    figure: 'childAttendance',
  },
  {
    figure: 'activities',
    route: '/(app)/parent/activities',
  },
];

/** The figures that someone of a school reads first. */
export function figureCards(role: UserRole, school: TenantType): FigureCard[] {
  const isNursery = school === 'KINDERGARTEN';
  if (role === 'STAFF') return STAFF;
  if (role === 'PARENT') return isNursery ? PARENT_OF_A_NURSERY : [];
  const cards =
    role === 'SCHOOL_ADMIN'
      ? isNursery
        ? DIRECTION_OF_A_NURSERY
        : DIRECTION_OF_A_PRIMARY
      : isNursery
        ? EDUCATOR
        : TEACHER_OF_A_PRIMARY;
  // A mixed school reads the figures of a primary school, and has the journal of a nursery.
  return school === 'MIXED' ? [...cards, JOURNAL] : cards;
}
