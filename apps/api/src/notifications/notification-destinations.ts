/**
 * Where a notification leads, for whoever receives it. One table for the
 * buttons of the mails, the pushes, the web app and the phone app, so that they
 * always agree.
 *
 * This file imports nothing: the tests of the web and of the phone app read it
 * as well, to check that each page exists and is open to its reader.
 */

/** The people of a school: nobody else receives notifications. */
export type NotificationReader = 'SCHOOL_ADMIN' | 'TEACHER' | 'STAFF' | 'PARENT';

export const NOTIFICATION_SUBJECTS = [
  'message',
  'announcement',
  'appointment',
  'grade',
  'absence',
  'invoice',
  'payment-reminder',
  'observation',
  'activity-report',
  'discipline',
  'infirmary',
  'journal',
  'leave',
  'payslip',
  'staff-account-closed',
] as const;
export type NotificationSubject = (typeof NOTIFICATION_SUBJECTS)[number];

export interface NotificationDestination {
  /** Page of the web app, without its language. */
  web: string;
  /** Screen of the phone app. */
  mobile: string;
}

/**
 * A segment written `:name` takes its value from the data of the notification,
 * and is left out when the data has none.
 */
interface Destination extends NotificationDestination {
  readers: readonly NotificationReader[];
}

const TEAM: readonly NotificationReader[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'];
const PARENTS: readonly NotificationReader[] = ['PARENT'];
const EVERYBODY: readonly NotificationReader[] = [...TEAM, ...PARENTS];

export const NOTIFICATION_DESTINATIONS: Record<NotificationSubject, readonly Destination[]> = {
  message: [
    {
      readers: EVERYBODY,
      web: '/messages/:conversationId',
      mobile: '/(app)/messages/:conversationId',
    },
  ],
  announcement: [
    { readers: EVERYBODY, web: '/announcements', mobile: '/(app)/messages/announcements' },
  ],
  appointment: [
    { readers: TEAM, web: '/appointments', mobile: '/(app)/manage/appointments' },
    { readers: PARENTS, web: '/appointments', mobile: '/(app)/parent/appointments' },
  ],
  grade: [{ readers: PARENTS, web: '/notes', mobile: '/(app)/pedagogy' }],
  absence: [{ readers: PARENTS, web: '/absences', mobile: '/(app)/parent/attendance' }],
  invoice: [{ readers: PARENTS, web: '/payments/:invoiceId', mobile: '/(app)/parent/payments' }],
  'payment-reminder': [{ readers: PARENTS, web: '/payments', mobile: '/(app)/parent/payments' }],
  observation: [{ readers: PARENTS, web: '/observations', mobile: '/(app)/parent/observations' }],
  'activity-report': [{ readers: PARENTS, web: '/activities', mobile: '/(app)/parent/activities' }],
  discipline: [{ readers: PARENTS, web: '/discipline', mobile: '/(app)/parent/discipline' }],
  infirmary: [{ readers: PARENTS, web: '/health', mobile: '/(app)/parent/health' }],
  journal: [{ readers: PARENTS, web: '/journal', mobile: '/(app)/life' }],
  leave: [
    {
      readers: ['SCHOOL_ADMIN'],
      web: '/hr?tab=leaves',
      mobile: '/(app)/manage/hr?tab=leaves',
    },
    {
      readers: ['TEACHER', 'STAFF'],
      web: '/mon-dossier?tab=leaves',
      mobile: '/(app)/manage/my-file?tab=leaves',
    },
  ],
  payslip: [
    {
      readers: ['TEACHER', 'STAFF'],
      web: '/mon-dossier?tab=payslips',
      mobile: '/(app)/manage/my-file?tab=payslips',
    },
  ],
  'staff-account-closed': [
    {
      readers: ['SCHOOL_ADMIN'],
      web: '/hr?tab=contracts',
      mobile: '/(app)/manage/hr?tab=contracts',
    },
  ],
};

const SUBJECT_OF_TYPE: Record<string, NotificationSubject> = {
  MESSAGE: 'message',
  ANNOUNCEMENT: 'announcement',
  APPOINTMENT: 'appointment',
  GRADE: 'grade',
  ATTENDANCE: 'absence',
  INVOICE: 'invoice',
  PAYMENT_REMINDER: 'payment-reminder',
  OBSERVATION: 'observation',
  ACTIVITY_REPORT: 'activity-report',
};

type NotificationData = Record<string, unknown> | null | undefined;

/** `SYSTEM` stands for several subjects: what the row holds tells them apart. */
function subjectOf(type: string, data: NotificationData): NotificationSubject | null {
  if (type !== 'SYSTEM') return SUBJECT_OF_TYPE[type] ?? null;
  if (data?.severity) return 'discipline';
  if (data?.outcome) return 'infirmary';
  if (data?.kind === 'journal') return 'journal';
  if (data?.kind === 'staff-account-closed') return 'staff-account-closed';
  if (data?.leaveId) return 'leave';
  if (data?.payslipId) return 'payslip';
  return null;
}

function fill(path: string, data: NotificationData): string {
  return path.replace(/\/:(\w+)/g, (_segment, name: string) => {
    const value = data?.[name];
    return typeof value === 'string' && value !== '' ? `/${encodeURIComponent(value)}` : '';
  });
}

/** Works from what is stored, so that the notifications of last year lead somewhere too. */
export function destinationOf(
  type: string,
  data: NotificationData,
  reader: string,
): NotificationDestination | null {
  const subject = subjectOf(type, data);
  const destination =
    subject && NOTIFICATION_DESTINATIONS[subject].find(({ readers }) => isOneOf(readers, reader));
  if (!destination) return null;
  const { web, mobile } = destination;
  return { web: fill(web, data), mobile: fill(mobile, data) };
}

const isOneOf = (readers: readonly string[], reader: string): boolean => readers.includes(reader);
