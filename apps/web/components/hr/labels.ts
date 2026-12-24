import type { ContractType, LeaveStatus, LeaveType, PayslipStatus } from '@/lib/api/hr';
import type { TextsOf } from '@/lib/i18n/texts-of';

import type { ContractStanding } from './contract-text';
import type { Tone } from './status-pill';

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

export const CONTRACT_TONES: Record<ContractStanding, Tone> = {
  COMING: 'waiting',
  RUNNING: 'good',
  OVER: 'neutral',
};

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  PAID: 'Congé payé',
  SICK: 'Maladie',
  UNPAID: 'Sans solde',
  OTHER: 'Autre',
};

interface StatusLook {
  label: string;
  tone: Tone;
}

export const LEAVE_STATUSES: Record<LeaveStatus, StatusLook> = {
  PENDING: { label: 'En attente', tone: 'waiting' },
  APPROVED: { label: 'Approuvé', tone: 'good' },
  REJECTED: { label: 'Refusé', tone: 'bad' },
  CANCELLED: { label: 'Annulé', tone: 'neutral' },
};

export const PAYSLIP_STATUSES: Record<PayslipStatus, StatusLook> = {
  DRAFT: { label: 'Brouillon', tone: 'waiting' },
  ISSUED: { label: 'Émise', tone: 'good' },
  CANCELLED: { label: 'Annulée', tone: 'neutral' },
};
