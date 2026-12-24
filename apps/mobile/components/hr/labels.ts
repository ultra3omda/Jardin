import { colors, type PickerOption } from '@klasso/ui-mobile';
import type {
  ContractType,
  LeaveStatus,
  LeaveType,
  PayslipLineKind,
  PayslipStatus,
} from '@/lib/api/hr';
import { PROBLEM_TEXT, SUCCESS_TEXT } from '@/lib/grades/grade-tone';
import type { ContractStanding } from './texts';

/** How the staff file is written on screen, for the direction and for the employees. */

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  CDI: 'CDI',
  CDD: 'CDD',
  VACATAIRE: 'Vacataire',
  TEMPS_PARTIEL: 'Temps partiel',
};

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  PAID: 'Congé payé',
  SICK: 'Maladie',
  UNPAID: 'Sans solde',
  OTHER: 'Autre',
};

export const LINE_KIND_LABELS: Record<PayslipLineKind, string> = {
  EARNING: 'Gain',
  DEDUCTION: 'Retenue',
};

export interface StatusLook {
  label: string;
  color: string;
}

const WAITING = colors.ambre[700];
const OVER = colors.ink[500];

export const CONTRACT_STANDINGS: Record<ContractStanding, StatusLook> = {
  COMING: { label: 'À venir', color: WAITING },
  RUNNING: { label: 'En cours', color: SUCCESS_TEXT },
  OVER: { label: 'Terminé', color: OVER },
};

export const LEAVE_STATUSES: Record<LeaveStatus, StatusLook> = {
  PENDING: { label: 'En attente', color: WAITING },
  APPROVED: { label: 'Approuvé', color: SUCCESS_TEXT },
  REJECTED: { label: 'Refusé', color: PROBLEM_TEXT },
  CANCELLED: { label: 'Annulé', color: OVER },
};

export const PAYSLIP_STATUSES: Record<PayslipStatus, StatusLook> = {
  DRAFT: { label: 'Brouillon', color: WAITING },
  ISSUED: { label: 'Émise', color: SUCCESS_TEXT },
  CANCELLED: { label: 'Annulée', color: OVER },
};

/** The choices of a `Picker`, in the order they are written above. */
export function optionsOf(labels: Record<string, string>): PickerOption[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}
