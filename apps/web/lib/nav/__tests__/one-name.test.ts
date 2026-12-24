import { describe, expect, it } from 'vitest';

import { LOCALES, MESSAGES } from '@/lib/test-utils/in-locale';

/**
 * The title of the page behind each entry of the menu, or the name of its list of tabs. Not here:
 * the home pages, which greet their reader.
 */
const TITLES: Record<string, string> = {
  myChildren: 'children.mine',
  students: 'fields.students',
  classes: 'classes.title',
  enrollments: 'students.enrolments.title',
  schedule: 'schedule.title',
  mySchedule: 'schedule.mine',
  teachers: 'fields.teachers',
  parents: 'parents.title',
  classPromotion: 'promotion.title',
  enterNotes: 'marks.entry',
  bulletins: 'reportCards.title',
  evaluations: 'evaluations.title',
  homework: 'homework.title',
  journal: 'journal.title',
  activities: 'activities.title',
  observations: 'observations.title',
  absences: 'rollCall.title',
  discipline: 'discipline.title',
  canteen: 'canteen.title',
  canteenDishes: 'canteen.dishesTitle',
  canteenReservations: 'canteen.mealsTitle',
  canteenStats: 'canteen.figuresTitle',
  transport: 'transport.title',
  health: 'health.title',
  security: 'security.title',
  messages: 'conversations.title',
  announcements: 'announcements.title',
  calendar: 'calendar.title',
  appointments: 'appointments.title',
  billing: 'invoices.title',
  feeTypes: 'fees.title',
  feeAssign: 'fees.owed.title',
  feeUnpaid: 'unpaid.title',
  payments: 'invoices.paymentsTitle',
  myInvoices: 'invoices.familyTitle',
  cashRegister: 'caisse.title',
  cashClosures: 'caisse.closuresTitle',
  expenses: 'expenses.title',
  suppliers: 'suppliers.title',
  subscription: 'subscription.title',
  hr: 'hr.title',
  ownFile: 'hr.ownTitle',
  establishment: 'settings.school.title',
  subjects: 'subjects.title',
  gradePeriods: 'terms.title',
  branding: 'settings.look.title',
  imports: 'imports.title',
  activityJournal: 'activityJournal.title',
  profile: 'profile.title',
  notifications: 'notifications.title',
  tenants: 'platform.schools.title',
  demoRequests: 'platform.demo.title',
  inviteTokens: 'platform.invites.title',
  organizations: 'sales.title',
  newOrg: 'sales.new',
  agents: 'sales.agents.title',
  audit: 'activityJournal.platform.title',
  analytics: 'platform.analytics.title',
};

/** The words written under a path such as `sales.agents.title`. */
const read = (texts: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce((part, key) => (part as Record<string, unknown> | undefined)?.[key], texts);

describe('the name of a page', () => {
  it.each(LOCALES)('is the same in the menu and on it, in %s', (locale) => {
    const inTheMenu = Object.keys(TITLES).map((id) => [id, read(MESSAGES[locale].shell.pages, id)]);
    const atTheTop = Object.entries(TITLES).map(([id, path]) => [id, read(MESSAGES[locale], path)]);

    expect(inTheMenu).toEqual(atTheTop);
    expect(inTheMenu.filter(([, name]) => typeof name !== 'string')).toEqual([]);
  });
});
