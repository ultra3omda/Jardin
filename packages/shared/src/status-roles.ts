/**
 * Where each status of Klasso stands among the six meanings (design-system/klasso/MASTER.md § 4.3).
 *
 * One table for the site and the mobile app, in place of the forty-four « status → colour »
 * tables that each page kept. The names are those of the database. A status is shown by
 * `StatusChip`, which adds a shape and a word: a colour never says anything alone.
 */
import type { StatusRole } from './design-tokens';

export const STATUS_ROLE = {
  attendance: { PRESENT: 'positive', LATE: 'caution', ABSENT: 'negative', EXCUSED: 'neutral' },
  invoice: {
    PAID: 'positive',
    PARTIAL: 'caution',
    OVERDUE: 'negative',
    PENDING: 'info',
    CANCELLED: 'neutral',
  },
  installment: { PAID: 'positive', OVERDUE: 'negative', PENDING: 'info' },
  feeAssignment: { PAID: 'positive', PARTIAL: 'caution', DUE: 'info', CANCELLED: 'neutral' },
  payment: { PAID: 'positive', PENDING: 'caution', FAILED: 'negative', REFUNDED: 'neutral' },
  subscription: {
    ACTIVE: 'positive',
    PAST_DUE: 'negative',
    TRIALING: 'info',
    CANCELED: 'neutral',
  },
  submission: { SUBMITTED: 'positive', LATE: 'caution', PENDING: 'info' },
  mood: { HAPPY: 'positive', UPSET: 'caution', SICK: 'negative', CALM: 'info', TIRED: 'rest' },
  reservation: { SERVED: 'positive', RESERVED: 'info', CANCELLED: 'neutral' },
  appointment: {
    CONFIRMED: 'positive',
    NO_SHOW: 'caution',
    REQUESTED: 'info',
    CANCELLED: 'neutral',
    COMPLETED: 'neutral',
  },
  leave: { APPROVED: 'positive', REJECTED: 'negative', PENDING: 'info' },
  contract: { ACTIVE: 'positive', ENDED: 'neutral' },
  payslip: { ISSUED: 'positive', DRAFT: 'neutral' },
  discipline: { MINOR: 'caution', MAJOR: 'negative', SUSPENSION: 'negative' },
  security: { LOW: 'info', MEDIUM: 'caution', HIGH: 'negative' },
  incident: { RESOLVED: 'positive', OPEN: 'caution' },
  infirmary: {
    RETURNED_TO_CLASS: 'positive',
    SENT_HOME: 'caution',
    EMERGENCY: 'negative',
    REFERRED: 'info',
  },
  tenant: { ACTIVE: 'positive', PENDING_ONBOARDING: 'info', SUSPENDED: 'negative' },
  domain: { ACTIVE: 'positive', PROVISIONING: 'info', FAILED: 'negative', NONE: 'neutral' },
  route: { ACTIVE: 'positive', INACTIVE: 'neutral' },
  sms: { SENT: 'positive', FAILED: 'negative', SKIPPED: 'neutral' },
  cashSession: { OPEN: 'info', CLOSED: 'neutral' },
  student: { ACTIVE: 'positive', ALUMNI: 'neutral' },
} as const satisfies Record<string, Record<string, StatusRole>>;

export type StatusDomain = keyof typeof STATUS_ROLE;
export type StatusOf<D extends StatusDomain> = keyof (typeof STATUS_ROLE)[D];

/** The enum of the database each domain shows (checked against `schema.prisma` by the spec). */
export const STATUS_ENUM: Record<StatusDomain, string> = {
  attendance: 'AttendanceStatus',
  invoice: 'InvoiceStatus',
  installment: 'InstallmentStatus',
  feeAssignment: 'FeeAssignmentStatus',
  payment: 'PaymentStatus',
  subscription: 'SubscriptionStatus',
  submission: 'SubmissionStatus',
  mood: 'ChildMood',
  reservation: 'ReservationStatus',
  appointment: 'AppointmentStatus',
  leave: 'LeaveStatus',
  contract: 'ContractStatus',
  payslip: 'PayslipStatus',
  discipline: 'DisciplineSeverity',
  security: 'SecuritySeverity',
  incident: 'IncidentStatus',
  infirmary: 'InfirmaryOutcome',
  tenant: 'TenantStatus',
  domain: 'DomainStatus',
  route: 'RouteStatus',
  sms: 'SmsStatus',
  cashSession: 'CashSessionStatus',
  student: 'StudentStatus',
};

/** The gravest states are filled, so they are seen before they are read. */
const FILLED: Partial<Record<StatusDomain, readonly string[]>> = {
  discipline: ['MAJOR', 'SUSPENSION'],
  security: ['HIGH'],
};

/**
 * The meaning of a status. A value this table does not know (a state added to the database
 * before the screens) is shown without a colour rather than with a wrong one.
 */
export function statusRoleOf(domain: StatusDomain, value: string): StatusRole {
  const roles: Record<string, StatusRole> = STATUS_ROLE[domain];
  return Object.hasOwn(roles, value) ? (roles[value] ?? 'neutral') : 'neutral';
}

/** Whether the chip of this status is filled. */
export function isFilledStatus(domain: StatusDomain, value: string): boolean {
  return FILLED[domain]?.includes(value) ?? false;
}

/** The shape that goes with each meaning: read by those who do not see the colour. */
export const STATUS_SHAPE = {
  positive: 'check',
  caution: 'clock',
  negative: 'alert',
  info: 'info',
  rest: 'moon',
  neutral: 'minus',
} as const satisfies Record<StatusRole, string>;

export type StatusShape = (typeof STATUS_SHAPE)[StatusRole];
