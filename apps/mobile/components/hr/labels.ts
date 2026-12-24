import type { ParseKeys } from 'i18next';

import { colors, type PickerOption } from '@klasso/ui-mobile';
import type {
  ContractType,
  LeaveStatus,
  LeaveType,
  PayslipLineKind,
  PayslipStatus,
} from '@/lib/api/hr';
import { PROBLEM_TEXT, SUCCESS_TEXT } from '@/lib/grades/grade-tone';
import i18n from '@/lib/i18n';
import type { ContractStanding } from './texts';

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

/** A status as a chip shows it. */
export interface StatusLook {
  label: string;
  color: string;
}

const WAITING = colors.ambre[700];
const OVER = colors.ink[500];

/** The word and the colour of a status; grey for one that is newer than this version of the app. */
export function lookOf<Code extends string>(
  names: Record<Code, Text>,
  tints: Record<Code, string>,
  code: Code,
): StatusLook {
  const tint: string | undefined = tints[code];
  return { label: nameOf(names, code), color: tint ?? OVER };
}

export const CONTRACT_STANDINGS = {
  COMING: 'hr.standings.COMING',
  RUNNING: 'hr.standings.RUNNING',
  OVER: 'hr.standings.OVER',
} as const satisfies Record<ContractStanding, Text>;

export const CONTRACT_COLORS: Record<ContractStanding, string> = {
  COMING: WAITING,
  RUNNING: SUCCESS_TEXT,
  OVER,
};

export const LEAVE_STATUSES = {
  PENDING: 'hr.leaveStatuses.PENDING',
  APPROVED: 'hr.leaveStatuses.APPROVED',
  REJECTED: 'hr.leaveStatuses.REJECTED',
  CANCELLED: 'hr.leaveStatuses.CANCELLED',
} as const satisfies Record<LeaveStatus, Text>;

export const LEAVE_COLORS: Record<LeaveStatus, string> = {
  PENDING: WAITING,
  APPROVED: SUCCESS_TEXT,
  REJECTED: PROBLEM_TEXT,
  CANCELLED: OVER,
};

export const PAYSLIP_STATUSES = {
  DRAFT: 'hr.payslipStatuses.DRAFT',
  ISSUED: 'hr.payslipStatuses.ISSUED',
  CANCELLED: 'hr.payslipStatuses.CANCELLED',
} as const satisfies Record<PayslipStatus, Text>;

export const PAYSLIP_COLORS: Record<PayslipStatus, string> = {
  DRAFT: WAITING,
  ISSUED: SUCCESS_TEXT,
  CANCELLED: OVER,
};

/** The choices of a `Picker`, in the order they are written above. */
export function optionsOf(labels: Record<string, string>): PickerOption[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}
