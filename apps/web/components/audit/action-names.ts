import { textFor, type JournalTexts } from './journal-texts';

/**
 * Every action that the API writes for a school, by what it is about, in the order in which a
 * director looks for it. A test of the API reads this file (`action-names.spec.ts`): it fails for
 * an action that is not here, or whose name is not in `activityJournal.json`.
 */
const SCHOOL_ACTIONS = [
  'student.created',
  'student.updated',
  'student.deleted',
  'student.restored',
  'student.bulk_imported',
  'student.exported',
  'student.class_attached',
  'parent_link.created',
  'parent_link.updated',
  'parent_link.deleted',
  'class.promotion_committed',
  'class.promotion_undone',
  'grade.created',
  'grade.updated',
  'grade.deleted',
  'evaluation.updated',
  'evaluation.deleted',
  'bulletin.issued',
  'bulletin.reissued',
  'subject.updated',
  'subject.archived',
  'subject.restored',
  'subject.deleted',
  'period.updated',
  'period.closed',
  'period.reopened',
  'period.deleted',
  'homework.updated',
  'homework.deleted',
  'homework_submission.updated',
  'attendance.corrected',
  'journal.updated',
  'journal.deleted',
  'observation.updated',
  'observation.deleted',
  'activity.updated',
  'activity.deleted',
  'activity.participants_added',
  'activity.participants_removed',
  'activity_report.updated',
  'discipline.updated',
  'discipline.resolved',
  'discipline.deleted',
  'health_record.created',
  'health_record.updated',
  'health_record.deleted',
  'infirmary_visit.created',
  'infirmary_visit.updated',
  'infirmary_visit.deleted',
  'vaccination.created',
  'vaccination.updated',
  'vaccination.deleted',
  'meal_plan.created',
  'meal_plan.updated',
  'meal_plan.deleted',
  'security_incident.updated',
  'security_incident.resolved',
  'security_incident.deleted',
  'safety_drill.updated',
  'safety_drill.deleted',
  'visitor_log.updated',
  'visitor_log.deleted',
  'announcement.created',
  'announcement.announced',
  'announcement.deleted',
  'calendar_event.deleted',
  'appointment.requested',
  'appointment.confirmed',
  'appointment.cancelled',
  'appointment.completed',
  'appointment.missed',
  'appointment_slot.deleted',
  'invoice.created',
  'invoice.updated',
  'invoice.cancelled',
  'payment.recorded',
  'payment.reversed',
  'cash_session.opened',
  'cash_session.closed',
  'expense.created',
  'expense.updated',
  'expense.deleted',
  'supplier.deleted',
  'contract.created',
  'contract.updated',
  'contract.ended',
  'contract.deleted',
  'leave.requested',
  'leave.approved',
  'leave.refused',
  'leave.cancelled',
  'payslip.generated',
  'payslip.component_added',
  'payslip.component_removed',
  'payslip.issued',
  'payslip.cancelled',
  'payslip.deleted',
  'import.completed',
  'users.account_opened',
  'users.account_updated',
  'users.account_closed',
  'users.account_reopened',
  'users.subjects_changed',
  'users.password_changed',
  'users.password_change_failed',
  'users.password_refused',
  'users.profile_updated',
  'users.session_revoked',
  'users.export_generated',
  'users.soft_deleted',
  'auth.login.success',
  'auth.login.failed',
  'auth.login.locked',
  'auth.login.blocked.email_unverified',
  'auth.logout',
  'auth.register',
  'auth.password.forgot',
  'auth.password.reset',
  'auth.email.verification_sent',
  'auth.email.verified',
  'auth.token_reuse_detected',
  'onboarding.completed',
  'school_contact.updated',
  'subscription.checkout_started',
  'subscription.activated',
  'ops.tenant_admin.password_set',
  'ops.import.completed',
] as const;

type Subject<Action> = Action extends `${infer Start}.${string}` ? Start : never;

const subjectOf = (action: (typeof SCHOOL_ACTIONS)[number]) =>
  action.slice(0, action.indexOf('.')) as Subject<typeof action>;

/** The actions about one thing, as a director looks for them. */
export interface ActionGroup {
  label: string;
  /** What they all begin with: `student.`. */
  beginning: string;
  actions: { action: string; name: string }[];
}

export function actionGroups(t: JournalTexts): ActionGroup[] {
  return [...new Set(SCHOOL_ACTIONS.map(subjectOf))].map((subject) => ({
    label: t(`subjects.${subject}`),
    beginning: `${subject}.`,
    actions: SCHOOL_ACTIONS.filter((action) => subjectOf(action) === subject).map((action) => ({
      action,
      name: actionName(action, t),
    })),
  }));
}

/** What an action is called, or its code when this version of the site does not know it. */
export const actionName = (action: string, t: JournalTexts): string =>
  textFor('actions', action, t) ?? action;
