import type {
  ContractStatus,
  ContractType,
  LeaveStatus,
  LeaveType,
  PayslipStatus,
} from '@/lib/api/hr';

import type { Tone } from './status-pill';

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

interface StatusLook {
  label: string;
  tone: Tone;
}

export const CONTRACT_STATUSES: Record<ContractStatus, StatusLook> = {
  ACTIVE: { label: 'En cours', tone: 'good' },
  ENDED: { label: 'Terminé', tone: 'neutral' },
};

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
