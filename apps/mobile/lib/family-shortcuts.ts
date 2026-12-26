import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { ParseKeys } from 'i18next';

import { colors } from '@klasso/ui-mobile';
import type { TenantType } from '@/lib/auth/types';

export interface FamilyShortcut {
  route: string;
  /** Where its name is, among the texts of the app: most of them bear the title of their screen. */
  label: ParseKeys;
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
}

/** The files of their children, which the bar of the tabs no longer has room for. */
const CHILD: FamilyShortcut = {
  route: '/(app)/students',
  label: 'shell.tabs.child',
  icon: 'happy-outline',
  color: colors.action,
};
const MARKS: FamilyShortcut = {
  route: '/(app)/pedagogy',
  label: 'home.shortcuts.marks',
  icon: 'ribbon-outline',
  color: colors.status.success500,
};
const HOMEWORK: FamilyShortcut = {
  route: '/(app)/parent/homework',
  label: 'homework.title',
  icon: 'reader-outline',
  color: colors.grape[500],
};
const SCHEDULE: FamilyShortcut = {
  route: '/(app)/parent/schedule',
  label: 'schedule.title',
  icon: 'calendar-outline',
  color: colors.status.info500,
};
const ATTENDANCE: FamilyShortcut = {
  route: '/(app)/parent/attendance',
  label: 'home.shortcuts.attendance',
  icon: 'checkbox-outline',
  color: colors.status.success500,
};
const DISCIPLINE: FamilyShortcut = {
  route: '/(app)/parent/discipline',
  label: 'discipline.title',
  icon: 'warning-outline',
  color: colors.status.danger500,
};
const HEALTH: FamilyShortcut = {
  route: '/(app)/parent/health',
  label: 'health.title',
  icon: 'medkit-outline',
  color: colors.status.danger500,
};
const OBSERVATIONS: FamilyShortcut = {
  route: '/(app)/parent/observations',
  label: 'observations.title',
  icon: 'eye-outline',
  color: colors.grape[600],
};
const CANTEEN: FamilyShortcut = {
  route: '/(app)/parent/canteen',
  label: 'canteen.title',
  icon: 'restaurant-outline',
  color: colors.teal[600],
};
const TRANSPORT: FamilyShortcut = {
  route: '/(app)/parent/transport',
  label: 'transport.title',
  icon: 'bus-outline',
  color: colors.gold[600],
};
const ACTIVITIES: FamilyShortcut = {
  route: '/(app)/parent/activities',
  label: 'activities.title',
  icon: 'color-palette-outline',
  color: colors.gold[600],
};
const APPOINTMENTS: FamilyShortcut = {
  route: '/(app)/parent/appointments',
  label: 'appointments.title',
  icon: 'calendar-outline',
  color: colors.teal[600],
};
const CALENDAR: FamilyShortcut = {
  route: '/(app)/parent/calendar',
  label: 'calendar.title',
  icon: 'calendar-number-outline',
  color: colors.grape[600],
};
const PAYMENTS: FamilyShortcut = {
  route: '/(app)/parent/payments',
  label: 'payments.title',
  icon: 'card-outline',
  color: colors.teal[600],
};
const JOURNAL: FamilyShortcut = {
  route: '/(app)/life',
  label: 'journal.title',
  icon: 'book-outline',
  color: colors.gold[500],
};
const MESSAGES: FamilyShortcut = {
  route: '/(app)/messages',
  label: 'conversations.title',
  icon: 'chatbubbles-outline',
  color: colors.ambre[500],
};

const TO_A_PUPIL = [
  CHILD,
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
  TRANSPORT,
  HEALTH,
  APPOINTMENTS,
  CALENDAR,
  DISCIPLINE,
];

/** At the nursery, the day of the child comes first; there are no marks, homework or incidents. */
const TO_A_NURSERY_CHILD = [
  CHILD,
  JOURNAL,
  ACTIVITIES,
  CANTEEN,
  MESSAGES,
  ATTENDANCE,
  OBSERVATIONS,
  TRANSPORT,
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
