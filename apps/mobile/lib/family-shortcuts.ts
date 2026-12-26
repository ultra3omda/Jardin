import type { ParseKeys } from 'i18next';

import type { IconName } from '@klasso/ui-mobile';
import type { TenantType } from '@/lib/auth/types';

export interface FamilyShortcut {
  route: string;
  /** Where its name is, among the texts of the app: most of them bear the title of their screen. */
  label: ParseKeys;
  /** What it means: a line icon, without a colour of its own (MASTER.md § 4.3). */
  icon: IconName;
}

/** The files of their children, which the bar of the tabs no longer has room for. */
const CHILD: FamilyShortcut = {
  route: '/(app)/students',
  label: 'shell.tabs.child',
  icon: 'smile',
};
const MARKS: FamilyShortcut = {
  route: '/(app)/pedagogy',
  label: 'home.shortcuts.marks',
  icon: 'award',
};
const HOMEWORK: FamilyShortcut = {
  route: '/(app)/parent/homework',
  label: 'homework.title',
  icon: 'document',
};
const SCHEDULE: FamilyShortcut = {
  route: '/(app)/parent/schedule',
  label: 'schedule.title',
  icon: 'calendar',
};
const ATTENDANCE: FamilyShortcut = {
  route: '/(app)/parent/attendance',
  label: 'home.shortcuts.attendance',
  icon: 'checklist',
};
const DISCIPLINE: FamilyShortcut = {
  route: '/(app)/parent/discipline',
  label: 'discipline.title',
  icon: 'alert',
};
const HEALTH: FamilyShortcut = {
  route: '/(app)/parent/health',
  label: 'health.title',
  icon: 'health',
};
const OBSERVATIONS: FamilyShortcut = {
  route: '/(app)/parent/observations',
  label: 'observations.title',
  icon: 'eye',
};
const CANTEEN: FamilyShortcut = {
  route: '/(app)/parent/canteen',
  label: 'canteen.title',
  icon: 'meal',
};
const TRANSPORT: FamilyShortcut = {
  route: '/(app)/parent/transport',
  label: 'transport.title',
  icon: 'bus',
};
const ACTIVITIES: FamilyShortcut = {
  route: '/(app)/parent/activities',
  label: 'activities.title',
  icon: 'palette',
};
const APPOINTMENTS: FamilyShortcut = {
  route: '/(app)/parent/appointments',
  label: 'appointments.title',
  icon: 'clock',
};
const CALENDAR: FamilyShortcut = {
  route: '/(app)/parent/calendar',
  label: 'calendar.title',
  icon: 'calendar-day',
};
const PAYMENTS: FamilyShortcut = {
  route: '/(app)/parent/payments',
  label: 'payments.title',
  icon: 'card',
};
const JOURNAL: FamilyShortcut = {
  route: '/(app)/life',
  label: 'journal.title',
  icon: 'journal',
};
const MESSAGES: FamilyShortcut = {
  route: '/(app)/messages',
  label: 'conversations.title',
  icon: 'message',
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
