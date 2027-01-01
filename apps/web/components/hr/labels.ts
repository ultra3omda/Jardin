import type {
  ContractEndReason,
  ContractStanding,
  FixedTermReason,
  PayBasis,
} from '@ecole-saas/shared';

import type {
  ContractType,
  LeaveStatus,
  LeaveType,
  PayslipLineKind,
  PayslipStatus,
} from '@/lib/api/hr';
import type { TextsOf } from '@/lib/i18n/texts-of';

// How the staff file names its codes, for the direction and for the employees.

type Texts = TextsOf<'hr'>;
type Text = Parameters<Texts>[0];

/** What a code is called; the code itself, when it is newer than this page. */
export function nameOf<Code extends string>(
  names: Record<Code, Text>,
  code: Code,
  t: Texts,
): string {
  const text: Text | undefined = names[code];
  return text ? t(text) : code;
}

/** What each of them is called, for a list of choices. */
export function namesOf<Code extends string>(
  names: Record<Code, Text>,
  t: Texts,
): Record<Code, string> {
  const named = Object.entries<Text>(names).map(([code, text]) => [code, t(text)]);
  return Object.fromEntries(named) as Record<Code, string>;
}

export const CONTRACT_TYPES = {
  CDI: 'contractTypes.CDI',
  CDD: 'contractTypes.CDD',
  VACATAIRE: 'contractTypes.VACATAIRE',
  TEMPS_PARTIEL: 'contractTypes.TEMPS_PARTIEL',
} as const satisfies Record<ContractType, string>;

export const CONTRACT_STANDINGS = {
  COMING: 'standings.COMING',
  RUNNING: 'standings.RUNNING',
  OVER: 'standings.OVER',
} as const satisfies Record<ContractStanding, string>;

export const PAY_BASES = {
  MONTHLY: 'payBases.MONTHLY',
  HOURLY: 'payBases.HOURLY',
} as const satisfies Record<PayBasis, string>;

export const FIXED_TERM_REASONS = {
  INCREASE: 'fixedTermReasons.INCREASE',
  REPLACEMENT: 'fixedTermReasons.REPLACEMENT',
  SEASONAL: 'fixedTermReasons.SEASONAL',
} as const satisfies Record<FixedTermReason, string>;

export const END_REASONS = {
  TERM: 'endReasons.TERM',
  RESIGNATION: 'endReasons.RESIGNATION',
  DISMISSAL: 'endReasons.DISMISSAL',
  AGREEMENT: 'endReasons.AGREEMENT',
  TRIAL: 'endReasons.TRIAL',
  RETIREMENT: 'endReasons.RETIREMENT',
  DEATH: 'endReasons.DEATH',
  OTHER: 'endReasons.OTHER',
} as const satisfies Record<ContractEndReason, string>;

export const LEAVE_TYPES = {
  PAID: 'leaveTypes.PAID',
  SICK: 'leaveTypes.SICK',
  UNPAID: 'leaveTypes.UNPAID',
  OTHER: 'leaveTypes.OTHER',
} as const satisfies Record<LeaveType, string>;

export const LEAVE_STATUSES = {
  PENDING: 'leaveStatuses.PENDING',
  APPROVED: 'leaveStatuses.APPROVED',
  REJECTED: 'leaveStatuses.REJECTED',
  CANCELLED: 'leaveStatuses.CANCELLED',
} as const satisfies Record<LeaveStatus, string>;

export const PAYSLIP_STATUSES = {
  DRAFT: 'payslipStatuses.DRAFT',
  ISSUED: 'payslipStatuses.ISSUED',
  CANCELLED: 'payslipStatuses.CANCELLED',
} as const satisfies Record<PayslipStatus, string>;

export const LINE_KINDS = {
  EARNING: 'lineKinds.EARNING',
  DEDUCTION: 'lineKinds.DEDUCTION',
} as const satisfies Record<PayslipLineKind, string>;
