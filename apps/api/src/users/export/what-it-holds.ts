/** What somebody finds in the export of their own data, and what they do not. */

/** The parts of the file, under these names. */
export type Section =
  | 'account'
  | 'school'
  | 'children'
  | 'appointments'
  | 'invoices'
  | 'employeeFile'
  | 'contracts'
  | 'leave'
  | 'payslips'
  | 'messagesSent'
  | 'notifications'
  | 'sessions'
  | 'actions'
  | 'emailChecks'
  | 'passwordResets'
  | 'invitations';

type Place = { section: Section; leftOut?: never } | { section?: never; leftOut: string };

const inFile = (section: Section): Place => ({ section });

const PUPIL_FILE: Place = {
  leftOut: 'The school file of a child: read in Klasso, and a copy is asked of the school.',
};
const WORK: Place = {
  leftOut: 'Recorded for the school, about somebody else: it belongs to the school.',
};
const ORGANISATION: Place = {
  leftOut: 'How the school is organised: read in the timetable and the classes.',
};

/**
 * Every column that names somebody. A new one must be placed here before it is merged: a test
 * compares this list with the schema.
 */
export const PEOPLE_IN_THE_SCHEMA: Record<string, Place> = {
  'RefreshToken.userId': inFile('sessions'),
  'AuditLog.userId': inFile('actions'),
  'EmailVerificationToken.userId': inFile('emailChecks'),
  'PasswordResetToken.userId': inFile('passwordResets'),
  'InviteToken.createdById': inFile('invitations'),
  'InviteToken.consumedByUserId': { leftOut: 'Repeats the day the account was opened.' },

  'ParentStudent.parentUserId': inFile('children'),
  'ParentStudent.studentId': inFile('children'),
  'Appointment.parentUserId': inFile('appointments'),
  'Appointment.studentId': inFile('appointments'),
  'Invoice.studentId': inFile('invoices'),

  'EmployeeFile.userId': inFile('employeeFile'),
  'EmploymentContract.userId': inFile('contracts'),
  'LeaveRequest.userId': inFile('leave'),
  'Payslip.userId': inFile('payslips'),

  'Message.senderId': inFile('messagesSent'),
  'Notification.userId': inFile('notifications'),
  'ConversationParticipant.userId': { leftOut: 'When a conversation was last opened.' },

  'ClassTeacher.teacherUserId': ORGANISATION,
  'TeacherSubject.teacherUserId': ORGANISATION,
  'TimeSlot.teacherUserId': ORGANISATION,
  'Activity.responsibleUserId': ORGANISATION,
  'AppointmentSlot.staffUserId': ORGANISATION,

  'ActivityParticipation.studentId': PUPIL_FILE,
  'Attendance.studentId': PUPIL_FILE,
  'Bulletin.studentId': PUPIL_FILE,
  'CanteenReservation.studentId': PUPIL_FILE,
  'DailyLogEntry.studentId': PUPIL_FILE,
  'DisciplineIncident.studentId': PUPIL_FILE,
  'FeeAssignment.studentId': PUPIL_FILE,
  'Grade.studentId': PUPIL_FILE,
  'HealthRecord.studentId': PUPIL_FILE,
  'HomeworkSubmission.studentId': PUPIL_FILE,
  'InfirmaryVisit.studentId': PUPIL_FILE,
  'MealPlan.studentId': PUPIL_FILE,
  'Observation.studentId': PUPIL_FILE,
  'TransportAssignment.studentId': PUPIL_FILE,
  'Vaccination.studentId': PUPIL_FILE,

  'ActivityReport.generatedById': WORK,
  'Announcement.authorId': WORK,
  'Attendance.recordedById': WORK,
  'Bulletin.generatedById': WORK,
  'CanteenReservation.createdById': WORK,
  'CashMovement.createdById': WORK,
  'CashRegisterSession.closedById': WORK,
  'CashRegisterSession.openedById': WORK,
  'ClassPromotionLog.executedById': WORK,
  'Contract.createdById': WORK,
  'DailyLogEntry.authorId': WORK,
  'DisciplineIncident.reportedById': WORK,
  'DisciplineIncident.resolvedById': WORK,
  'Evaluation.createdById': WORK,
  'Expense.recordedById': WORK,
  'HealthRecord.updatedById': WORK,
  'Homework.createdById': WORK,
  'InfirmaryVisit.recordedById': WORK,
  'LeaveRequest.reviewedById': WORK,
  'Observation.authorId': WORK,
  'Payment.recordedById': WORK,
  'SafetyDrill.recordedById': WORK,
  'SecurityIncident.reportedById': WORK,
  'SecurityIncident.resolvedById': WORK,
  'Vaccination.recordedById': WORK,
  'VisitorLog.recordedById': WORK,
};

/** The last ones only: the direction of a school makes hundreds a day. */
export const ACTIONS_KEPT = 1000;

/** At the top of the file, for whoever opens it. */
export const ABOUT: readonly string[] = [
  'Ce fichier contient :',
  'account : votre fiche, votre téléphone et vos préférences de notification ;',
  'school : votre établissement ;',
  'children : les enfants rattachés à votre compte ;',
  'appointments : les rendez-vous que vous avez demandés ;',
  'invoices : les factures de vos enfants et leurs paiements ;',
  'employeeFile : votre dossier légal de salarié (pièce d’identité, CNSS, situation de famille, RIB) ;',
  'contracts, leave, payslips : vos contrats, vos congés et les fiches de paie émises à votre nom ;',
  'messagesSent : les messages que vous avez envoyés ;',
  'notifications : les notifications que vous avez reçues ;',
  'sessions : vos connexions ;',
  `actions : vos ${ACTIONS_KEPT} dernières actions dans Klasso ;`,
  'emailChecks, passwordResets : les liens de vérification et de réinitialisation demandés ;',
  'invitations : les invitations que vous avez envoyées.',
  'Une partie vide signifie que Klasso n’a rien à ce sujet.',
  'N’y figurent pas : le dossier scolaire de vos enfants (notes, présences, santé…), les messages reçus, les remarques internes de l’établissement et ce que vous avez saisi pour lui. Demandez-en une copie à l’établissement.',
  'Votre mot de passe n’y figure pas : Klasso n’en garde qu’une empreinte illisible.',
];
