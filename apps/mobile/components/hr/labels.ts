import type {
  ContractEndReason,
  ContractStanding,
  FixedTermReason,
  PayBasis,
  StatusDomain,
} from '@ecole-saas/shared';
import type { ParseKeys } from 'i18next';

import type { PickerOption, StatusChipProps } from '@klasso/ui-mobile';
import type {
  ContractType,
  LeaveStatus,
  LeaveType,
  PayslipLineKind,
  PayslipStatus,
} from '@/lib/api/hr';
import i18n from '@/lib/i18n';

/** How the staff file names its codes, for the direction and for the employees. */

type Text = Extract<ParseKeys, `hr.${string}`>;

/** What a code is called; the code itself, when it is newer than this version of the app. */
export function nameOf<Code extends string>(names: Record<Code, Text>, code: Code): string {
  const text: Text | undefined = names[code];
  return text ? i18n.t(text) : code;
}

/** What each of them is called, for a list of choices. */
export function namesOf<Code extends string>(names: Record<Code, Text>): Record<Code, string> {
  const named = Object.entries<Text>(names).map(([code, text]) => [code, i18n.t(text)]);
  return Object.fromEntries(named) as Record<Code, string>;
}

export const CONTRACT_TYPES = {
  CDI: 'hr.contractTypes.CDI',
  CDD: 'hr.contractTypes.CDD',
  VACATAIRE: 'hr.contractTypes.VACATAIRE',
  TEMPS_PARTIEL: 'hr.contractTypes.TEMPS_PARTIEL',
} as const satisfies Record<ContractType, Text>;

export const PAY_BASES = {
  MONTHLY: 'hr.payBases.MONTHLY',
  HOURLY: 'hr.payBases.HOURLY',
} as const satisfies Record<PayBasis, Text>;

export const FIXED_TERM_REASONS = {
  INCREASE: 'hr.fixedTermReasons.INCREASE',
  REPLACEMENT: 'hr.fixedTermReasons.REPLACEMENT',
  SEASONAL: 'hr.fixedTermReasons.SEASONAL',
} as const satisfies Record<FixedTermReason, Text>;

export const END_REASONS = {
  TERM: 'hr.endReasons.TERM',
  RESIGNATION: 'hr.endReasons.RESIGNATION',
  DISMISSAL: 'hr.endReasons.DISMISSAL',
  AGREEMENT: 'hr.endReasons.AGREEMENT',
  TRIAL: 'hr.endReasons.TRIAL',
  RETIREMENT: 'hr.endReasons.RETIREMENT',
  DEATH: 'hr.endReasons.DEATH',
  OTHER: 'hr.endReasons.OTHER',
} as const satisfies Record<ContractEndReason, Text>;

export const LEAVE_TYPES = {
  PAID: 'hr.leaveTypes.PAID',
  SICK: 'hr.leaveTypes.SICK',
  UNPAID: 'hr.leaveTypes.UNPAID',
  OTHER: 'hr.leaveTypes.OTHER',
} as const satisfies Record<LeaveType, Text>;

export const LINE_KINDS = {
  EARNING: 'hr.lineKinds.EARNING',
  DEDUCTION: 'hr.lineKinds.DEDUCTION',
} as const satisfies Record<PayslipLineKind, Text>;

/** A status as `StatusChip` shows it: its word, and where it stands among the six meanings. */
export type StatusLook = StatusChipProps;

/**
 * The word of a status, and the domain whose table gives its meaning (`status-roles.ts` of
 * @ecole-saas/shared). One that is newer than this version of the app shows its code, without a
 * colour.
 */
export function lookOf<Code extends string>(
  names: Record<Code, Text>,
  domain: StatusDomain,
  code: Code,
): StatusLook {
  return { label: nameOf(names, code), domain, value: code };
}

export const CONTRACT_STANDINGS = {
  COMING: 'hr.standings.COMING',
  RUNNING: 'hr.standings.RUNNING',
  OVER: 'hr.standings.OVER',
} as const satisfies Record<ContractStanding, Text>;

/**
 * Where a contract stands is worked out from its days: one that runs or is over is shown as the
 * state the database keeps for it, one that has not started is something planned.
 */
export function standingLook(standing: ContractStanding): StatusLook {
  const label = nameOf(CONTRACT_STANDINGS, standing);
  if (standing === 'COMING') return { label, role: 'info' };
  return { label, domain: 'contract', value: standing === 'RUNNING' ? 'ACTIVE' : 'ENDED' };
}

export const LEAVE_STATUSES = {
  PENDING: 'hr.leaveStatuses.PENDING',
  APPROVED: 'hr.leaveStatuses.APPROVED',
  REJECTED: 'hr.leaveStatuses.REJECTED',
  CANCELLED: 'hr.leaveStatuses.CANCELLED',
} as const satisfies Record<LeaveStatus, Text>;

export const PAYSLIP_STATUSES = {
  DRAFT: 'hr.payslipStatuses.DRAFT',
  ISSUED: 'hr.payslipStatuses.ISSUED',
  CANCELLED: 'hr.payslipStatuses.CANCELLED',
} as const satisfies Record<PayslipStatus, Text>;

/** The choices of a `Picker`, in the order they are written above. */
export function optionsOf(labels: Record<string, string>): PickerOption[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}
