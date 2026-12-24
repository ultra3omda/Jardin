import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

import type { KpiVariant } from '@klasso/ui-mobile';
import type { TenantType, UserRole } from '@/lib/auth/types';
import type fr from '@/lib/i18n/locales/fr';
import type { FigureId } from './figures';

export interface FigureCard {
  figure: FigureId;
  /** What it is called in `home.figures`, when the figure alone does not say who is counted. */
  name?: keyof (typeof fr)['home']['figures'];
  variant: KpiVariant;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** The screen that lists what the card counts, when the phone has one. */
  route?: string;
}

const CHILDREN_PRESENT: FigureCard = {
  figure: 'present',
  variant: 'green',
  icon: 'checkmark-done-outline',
  route: '/(app)/classes',
};
const JOURNAL: FigureCard = {
  figure: 'journal',
  variant: 'amber',
  icon: 'book-outline',
  route: '/(app)/life',
};

const DIRECTION_OF_A_PRIMARY: FigureCard[] = [
  {
    figure: 'pupils',
    variant: 'blue',
    icon: 'people-outline',
    route: '/(app)/students',
  },
  {
    figure: 'attendance',
    variant: 'green',
    icon: 'checkmark-circle-outline',
    route: '/(app)/classes',
  },
  {
    figure: 'overdueInvoices',
    variant: 'orange',
    icon: 'card-outline',
    route: '/(app)/manage/finance',
  },
  {
    figure: 'average',
    variant: 'amber',
    icon: 'school-outline',
    route: '/(app)/pedagogy',
  },
];

const DIRECTION_OF_A_NURSERY: FigureCard[] = [
  {
    figure: 'pupils',
    name: 'children',
    variant: 'pink',
    icon: 'happy-outline',
    route: '/(app)/students',
  },
  CHILDREN_PRESENT,
  JOURNAL,
  {
    figure: 'activities',
    variant: 'purple',
    icon: 'color-palette-outline',
    route: '/(app)/manage/activities',
  },
];

const TEACHER_OF_A_PRIMARY: FigureCard[] = [
  {
    figure: 'pupils',
    name: 'ownPupils',
    variant: 'blue',
    icon: 'people-outline',
    route: '/(app)/students',
  },
  {
    figure: 'testsToGrade',
    variant: 'orange',
    icon: 'create-outline',
    route: '/(app)/pedagogy/evaluations',
  },
  {
    figure: 'lessons',
    variant: 'green',
    icon: 'calendar-outline',
    route: '/(app)/classes/schedule',
  },
];

const EDUCATOR: FigureCard[] = [
  {
    figure: 'pupils',
    name: 'ownChildren',
    variant: 'pink',
    icon: 'happy-outline',
    route: '/(app)/students',
  },
  CHILDREN_PRESENT,
  JOURNAL,
];

const STAFF: FigureCard[] = [
  {
    figure: 'meals',
    variant: 'blue',
    icon: 'restaurant-outline',
    route: '/(app)/manage/canteen',
  },
  {
    figure: 'buses',
    variant: 'orange',
    icon: 'bus-outline',
    route: '/(app)/manage/transport',
  },
  // The phone has the health records of the pupils, not the list of the visits.
  {
    figure: 'infirmary',
    variant: 'green',
    icon: 'medkit-outline',
  },
];

/** Before the journal of the day, which tells the rest. */
const PARENT_OF_A_NURSERY: FigureCard[] = [
  {
    figure: 'childAttendance',
    variant: 'green',
    icon: 'checkmark-done-outline',
  },
  {
    figure: 'activities',
    variant: 'purple',
    icon: 'color-palette-outline',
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
