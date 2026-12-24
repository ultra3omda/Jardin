import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

import type { TenantType } from '@/lib/auth/types';

export interface FamilyShortcut {
  route: string;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
}

const MARKS: FamilyShortcut = {
  route: '/(app)/pedagogy',
  label: 'Notes',
  icon: 'ribbon-outline',
  color: '#22c55e',
};
const HOMEWORK: FamilyShortcut = {
  route: '/(app)/parent/homework',
  label: 'Devoirs',
  icon: 'reader-outline',
  color: '#8b5cf6',
};
const SCHEDULE: FamilyShortcut = {
  route: '/(app)/parent/schedule',
  label: 'Emploi du temps',
  icon: 'calendar-outline',
  color: '#3b82f6',
};
const ATTENDANCE: FamilyShortcut = {
  route: '/(app)/parent/attendance',
  label: 'Présences',
  icon: 'checkbox-outline',
  color: '#22c55e',
};
const DISCIPLINE: FamilyShortcut = {
  route: '/(app)/parent/discipline',
  label: 'Discipline',
  icon: 'warning-outline',
  color: '#ef4444',
};
const HEALTH: FamilyShortcut = {
  route: '/(app)/parent/health',
  label: 'Santé',
  icon: 'medkit-outline',
  color: '#ef4444',
};
const OBSERVATIONS: FamilyShortcut = {
  route: '/(app)/parent/observations',
  label: 'Observations',
  icon: 'eye-outline',
  color: '#671bf0',
};
const CANTEEN: FamilyShortcut = {
  route: '/(app)/parent/canteen',
  label: 'Cantine',
  icon: 'restaurant-outline',
  color: '#02a896',
};
const ACTIVITIES: FamilyShortcut = {
  route: '/(app)/parent/activities',
  label: 'Activités',
  icon: 'color-palette-outline',
  color: '#f08d00',
};
const APPOINTMENTS: FamilyShortcut = {
  route: '/(app)/parent/appointments',
  label: 'Rendez-vous',
  icon: 'calendar-outline',
  color: '#02a896',
};
const CALENDAR: FamilyShortcut = {
  route: '/(app)/parent/calendar',
  label: 'Calendrier',
  icon: 'calendar-number-outline',
  color: '#671bf0',
};
const PAYMENTS: FamilyShortcut = {
  route: '/(app)/parent/payments',
  label: 'Paiements',
  icon: 'card-outline',
  color: '#14b8a6',
};
const JOURNAL: FamilyShortcut = {
  route: '/(app)/life',
  label: 'Journal',
  icon: 'book-outline',
  color: '#f59e0b',
};
const MESSAGES: FamilyShortcut = {
  route: '/(app)/messages',
  label: 'Messages',
  icon: 'chatbubbles-outline',
  color: '#ec4899',
};

const TO_A_PUPIL = [
  MARKS,
  HOMEWORK,
  SCHEDULE,
  ATTENDANCE,
  PAYMENTS,
  MESSAGES,
  JOURNAL,
  OBSERVATIONS,
  ACTIVITIES,
  CANTEEN,
  HEALTH,
  APPOINTMENTS,
  CALENDAR,
  DISCIPLINE,
];

/** At the nursery, the day of the child comes first; there are no marks, homework or incidents. */
const TO_A_NURSERY_CHILD = [
  JOURNAL,
  ACTIVITIES,
  CANTEEN,
  MESSAGES,
  ATTENDANCE,
  OBSERVATIONS,
  HEALTH,
  SCHEDULE,
  APPOINTMENTS,
  CALENDAR,
  PAYMENTS,
];

/** The ways a parent finds on their first screen, the most useful ones first. */
export function familyShortcuts(school: TenantType): FamilyShortcut[] {
  return school === 'KINDERGARTEN' ? TO_A_NURSERY_CHILD : TO_A_PUPIL;
}
