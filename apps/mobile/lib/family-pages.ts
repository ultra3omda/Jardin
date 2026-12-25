import type { ParseKeys } from 'i18next';

interface FamilyPage {
  /** Its file in `app/(app)/parent/`. */
  page: string;
  /** Where its name is, among the texts of the app. */
  title: ParseKeys;
}

/** The pages made for parents. Each stands alone: "back" leads where the parent came from. */
export const FAMILY_PAGES: readonly FamilyPage[] = [
  { page: 'schedule', title: 'schedule.title' },
  { page: 'payments', title: 'payments.title' },
  { page: 'homework', title: 'homework.title' },
  { page: 'observations', title: 'observations.title' },
  { page: 'canteen', title: 'canteen.title' },
  { page: 'transport', title: 'transport.title' },
  { page: 'activities', title: 'activities.title' },
  { page: 'appointments', title: 'appointments.title' },
  { page: 'calendar', title: 'calendar.title' },
  { page: 'attendance', title: 'rollCall.family.title' },
  { page: 'discipline', title: 'discipline.title' },
  { page: 'health', title: 'health.title' },
];
